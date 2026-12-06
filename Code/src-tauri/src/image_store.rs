use std::future::Future;
use std::path::Path;

use serde::Deserialize;
use sha2::{Digest, Sha256};
use tauri::ipc::InvokeBody;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_sql::DbInstances;

fn normalize_ext(ext: &str) -> Result<String, String> {
    let ext = ext.to_ascii_lowercase();
    match ext.as_str() {
        "jpg" | "jpeg" | "png" | "webp" => Ok(ext),
        other => Err(format!("unsupported image file type: {other}")),
    }
}

pub(crate) fn sniff_ext(bytes: &[u8]) -> Result<&'static str, String> {
    match bytes {
        [0xFF, 0xD8, 0xFF, ..] => Ok("jpg"),
        [0x89, b'P', b'N', b'G', ..] => Ok("png"),
        _ if bytes.len() > 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" => Ok("webp"),
        _ => Err("not a JPEG, PNG or WebP picture".to_string()),
    }
}

pub fn image_rel_path(bytes: &[u8], ext: &str) -> Result<String, String> {
    let ext = normalize_ext(ext)?;
    let digest = Sha256::digest(bytes);
    let h: String = digest.iter().map(|&b| format!("{b:02x}")).collect();
    let seg1 = &h[0..2];
    let seg2 = &h[2..4];
    Ok(format!("images/{seg1}/{seg2}/{h}.{ext}"))
}

pub async fn store_with<F, Fut>(
    base: &Path,
    rel: &str,
    bytes: &[u8],
    insert: F,
) -> Result<(), String>
where
    F: FnOnce() -> Fut,
    Fut: Future<Output = Result<(), String>>,
{
    let target = base.join(rel);
    let mut created = false;

    if !target.exists() {
        let parent = target.parent();
        if let Some(p) = parent {
            tokio::fs::create_dir_all(p)
                .await
                .map_err(|e| format!("create_dir_all failed: {e}"))?;
        }
        let mut tmp = target.clone();
        let name = target
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default();
        tmp.set_file_name(format!("{name}.{}.tmp", new_event_id(bytes)));

        tokio::fs::write(&tmp, bytes)
            .await
            .map_err(|e| format!("write tmp failed: {e}"))?;
        if let Err(e) = tokio::fs::rename(&tmp, &target).await {
            let _ = tokio::fs::remove_file(&tmp).await;
            if !target.exists() {
                return Err(format!("rename tmp failed: {e}"));
            }
        } else {
            created = true;
        }
    }

    match insert().await {
        Ok(()) => Ok(()),
        Err(e) => {
            if created {
                let _ = tokio::fs::remove_file(&target).await;
            }
            Err(e)
        }
    }
}

#[derive(Debug, Deserialize)]
struct PhotoEventMeta {
    tank_id: String,
    event_type: String,
    title: String,
    #[serde(default)]
    note: Option<String>,
    occurred_at: String,
    ext: String,
}

fn percent_decode(s: &str) -> Result<String, String> {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            if i + 2 >= bytes.len() {
                return Err("truncated percent-escape in x-meta".to_string());
            }
            let hi = hex_val(bytes[i + 1])?;
            let lo = hex_val(bytes[i + 2])?;
            out.push((hi * 16 + lo) as u8);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).map_err(|e| format!("x-meta is not valid UTF-8: {e}"))
}

fn hex_val(c: u8) -> Result<u8, String> {
    match c {
        b'0'..=b'9' => Ok(c - b'0'),
        b'a'..=b'f' => Ok(c - b'a' + 10),
        b'A'..=b'F' => Ok(c - b'A' + 10),
        _ => Err(format!("invalid hex digit in percent-escape: {}", c as char)),
    }
}

fn new_event_id(bytes: &[u8]) -> String {
    let now_ns = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let h: String = Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect();
    let mut s = format!("{now_ns:016x}{h}");
    s.truncate(32);
    format!(
        "{}-{}-{}-{}-{}",
        &s[0..8], &s[8..12], &s[12..16], &s[16..20], &s[20..32]
    )
}

#[tauri::command]
pub async fn add_photo_event(
    app: AppHandle,
    db: State<'_, DbInstances>,
    request: tauri::ipc::Request<'_>,
) -> Result<String, String> {
    let meta_raw = request
        .headers()
        .get("x-meta")
        .and_then(|h| h.to_str().ok())
        .ok_or_else(|| "missing 'x-meta' header".to_string())?;
    let meta: PhotoEventMeta = serde_json::from_str(&percent_decode(meta_raw)?)
        .map_err(|e| format!("invalid 'x-meta' payload: {e}"))?;

    let bytes: &[u8] = match request.body() {
        InvokeBody::Raw(data) => data,
        _ => return Err("only a raw photo body (InvokeBody::Raw) is accepted".to_string()),
    };
    if bytes.len() > 20 * 1024 * 1024 {
        return Err("image exceeds the 20 MB limit".to_string());
    }

    let ext = sniff_ext(bytes)?;
    let rel = image_rel_path(bytes, ext)?;
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir() failed: {e}"))?;

    store_with(&base, &rel, bytes, || async {
        let instances = db.0.read().await;
        let pool = match instances.get(crate::DB_URL) {
            Some(tauri_plugin_sql::DbPool::Sqlite(p)) => p,
            _ => return Err("The database is not open yet".to_string()),
        };
        let id = new_event_id(bytes);
        let occurred = meta.occurred_at.clone();
        let stmt = crate::Stmt {
            sql: "INSERT INTO tank_ledger_events \
                          (id, tank_id, event_type, occurred_at, title, photo_path, note, created_at) \
                          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)"
                .to_string(),
            params: vec![
                serde_json::Value::String(id),
                serde_json::Value::String(meta.tank_id.clone()),
                serde_json::Value::String(meta.event_type.clone()),
                serde_json::Value::String(occurred.clone()),
                serde_json::Value::String(meta.title.clone()),
                serde_json::Value::String(rel.clone()),
                meta.note
                    .clone()
                    .map(serde_json::Value::String)
                    .unwrap_or(serde_json::Value::Null),
                serde_json::Value::String(occurred),
            ],
        };
        crate::run_tx(pool, &[stmt]).await
    })
    .await?;

    Ok(rel)
}

pub const SPECIMEN_PHOTO_MAX: u32 = 2560;

pub fn to_webp(bytes: &[u8]) -> Result<Vec<u8>, String> {
    let bad = |e: &dyn std::fmt::Display| format!("Couldn't read that picture (JPEG, PNG or WebP only): {e}");
    let mut reader = image::ImageReader::new(std::io::Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|e| bad(&e))?;
    let mut limits = image::Limits::default();
    limits.max_image_width = Some(12000);
    limits.max_image_height = Some(12000);
    limits.max_alloc = Some(256 << 20);
    reader.limits(limits);
    let img = reader.decode().map_err(|e| bad(&e))?;
    let img = if img.width().max(img.height()) > SPECIMEN_PHOTO_MAX {
        img.resize(SPECIMEN_PHOTO_MAX, SPECIMEN_PHOTO_MAX, image::imageops::FilterType::Lanczos3)
    } else {
        img
    };
    let rgba = image::DynamicImage::ImageRgba8(img.to_rgba8());
    let mut out = Vec::new();
    rgba.write_with_encoder(image::codecs::webp::WebPEncoder::new_lossless(&mut out))
        .map_err(|e| format!("WebP encoding failed: {e}"))?;
    Ok(out)
}

#[derive(Debug, Deserialize)]
struct SpecimenPhotoMeta {
    slug: String,
    #[serde(default)]
    caption: Option<String>,
    created_at: String,
    #[serde(default)]
    sex: Option<String>,
}

fn check_sex(sex: &Option<String>) -> Result<(), String> {
    match sex.as_deref() {
        None | Some("male") | Some("female") => Ok(()),
        Some(_) => Err("sex must be 'male' or 'female'".to_string()),
    }
}

#[tauri::command]
pub async fn add_specimen_photo(
    app: AppHandle,
    db: State<'_, DbInstances>,
    request: tauri::ipc::Request<'_>,
) -> Result<String, String> {
    let meta_raw = request
        .headers()
        .get("x-meta")
        .and_then(|h| h.to_str().ok())
        .ok_or_else(|| "missing 'x-meta' header".to_string())?;
    let meta: SpecimenPhotoMeta = serde_json::from_str(&percent_decode(meta_raw)?)
        .map_err(|e| format!("invalid 'x-meta' payload: {e}"))?;
    if meta.slug.trim().is_empty() {
        return Err("missing species slug".to_string());
    }
    check_sex(&meta.sex)?;
    let bytes: &[u8] = match request.body() {
        InvokeBody::Raw(data) => data,
        _ => return Err("only a raw photo body (InvokeBody::Raw) is accepted".to_string()),
    };
    if bytes.len() > 40 * 1024 * 1024 {
        return Err("image exceeds the 40 MB limit".to_string());
    }
    let bytes_owned = bytes.to_vec();
    let webp = tauri::async_runtime::spawn_blocking(move || to_webp(&bytes_owned))
        .await
        .map_err(|e| e.to_string())??;
    let rel = image_rel_path(&webp, "webp")?;
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir() failed: {e}"))?;
    store_with(&base, &rel, &webp, || async {
        let instances = db.0.read().await;
        let pool = match instances.get(crate::DB_URL) {
            Some(tauri_plugin_sql::DbPool::Sqlite(p)) => p,
            _ => return Err("The database is not open yet".to_string()),
        };
        let stmt = crate::Stmt {
            sql: "INSERT INTO specimen_photos (slug, photo_path, caption, created_at, sex) VALUES ($1, $2, $3, $4, $5)"
                .to_string(),
            params: vec![
                serde_json::Value::String(meta.slug.clone()),
                serde_json::Value::String(rel.clone()),
                meta.caption
                    .clone()
                    .filter(|c| !c.trim().is_empty())
                    .map(serde_json::Value::String)
                    .unwrap_or(serde_json::Value::Null),
                serde_json::Value::String(meta.created_at.clone()),
                meta.sex.clone().map(serde_json::Value::String).unwrap_or(serde_json::Value::Null),
            ],
        };
        crate::run_tx(pool, &[stmt]).await
    })
    .await?;
    Ok(rel)
}

#[cfg(test)]
mod tests {
    use super::{check_sex, image_rel_path, sniff_ext, store_with, to_webp, SpecimenPhotoMeta, SPECIMEN_PHOTO_MAX};

    #[test]
    fn specimen_meta_sex_is_optional_and_checked() {
        let m: SpecimenPhotoMeta = serde_json::from_str(r#"{"slug":"a","created_at":"x"}"#).unwrap();
        assert!(check_sex(&m.sex).is_ok());
        let m: SpecimenPhotoMeta = serde_json::from_str(r#"{"slug":"a","created_at":"x","sex":"female"}"#).unwrap();
        assert!(check_sex(&m.sex).is_ok());
        assert!(check_sex(&Some("both".to_string())).is_err());
    }

    #[test]
    fn sniff_ext_accepts_pictures_and_refuses_blobs() {
        assert_eq!(sniff_ext(&png(4, 4)).unwrap(), "png");
        assert_eq!(sniff_ext(&[0xFF, 0xD8, 0xFF, 0xE0, 0]).unwrap(), "jpg");
        assert!(sniff_ext(b"just some text, not a picture").is_err());
    }

    fn png(w: u32, h: u32) -> Vec<u8> {
        let img = image::DynamicImage::ImageRgb8(image::RgbImage::from_fn(w, h, |x, y| image::Rgb([(x % 256) as u8, (y % 256) as u8, 90])));
        let mut out = std::io::Cursor::new(Vec::new());
        img.write_to(&mut out, image::ImageFormat::Png).unwrap();
        out.into_inner()
    }

    #[test]
    fn to_webp_converts_a_png_and_keeps_its_size() {
        let out = to_webp(&png(320, 200)).unwrap();
        assert_eq!(&out[0..4], b"RIFF");
        assert_eq!(&out[8..12], b"WEBP");
        let back = image::load_from_memory(&out).unwrap();
        assert_eq!((back.width(), back.height()), (320, 200), "a small picture is never upscaled");
    }

    #[test]
    fn to_webp_caps_the_longest_side() {
        let back = image::load_from_memory(&to_webp(&png(SPECIMEN_PHOTO_MAX * 2, 1000)).unwrap()).unwrap();
        assert_eq!(back.width(), SPECIMEN_PHOTO_MAX);
        assert_eq!(back.height(), 500, "keeps the aspect ratio");
    }

    #[test]
    fn to_webp_refuses_what_is_not_a_picture() {
        assert!(to_webp(b"not a picture").unwrap_err().contains("JPEG, PNG or WebP"));
    }
    use std::path::{Path, PathBuf};

    fn unique_dir(tag: &str) -> PathBuf {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = std::env::temp_dir().join(format!(
            "app_aquatic_image_store_{}_{}_{}",
            std::process::id(),
            nanos,
            tag
        ));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    fn any_tmp(dir: &Path) -> bool {
        fn scan(d: &Path) -> bool {
            let Ok(rd) = std::fs::read_dir(d) else { return false; };
            rd.flatten().any(|entry| {
                let name = entry.file_name();
                let n = name.to_string_lossy();
                if n.contains(".tmp") {
                    return true;
                }
                if entry.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                    return scan(&entry.path());
                }
                false
            })
        }
        scan(dir)
    }

    #[tokio::test]
    async fn path_shape_is_sharded_64hex_jpg() {
        let rel = image_rel_path(b"some bytes", "jpg").unwrap();
        let parts: Vec<&str> = rel.split('/').collect();
        assert_eq!(parts.len(), 4, "{rel}");
        assert_eq!(parts[0], "images");
        assert_eq!(parts[1].len(), 2);
        assert_eq!(parts[2].len(), 2);
        let name = parts[3].strip_suffix(".jpg").expect("filename ends with .jpg");
        assert_eq!(name.len(), 64, "sha-256 hex must be 64 chars");
        assert!(name.bytes().all(|b| b.is_ascii_hexdigit()));
        assert_eq!(parts[1], &name[0..2]);
        assert_eq!(parts[2], &name[2..4]);
    }

    #[tokio::test]
    async fn unknown_extension_is_rejected() {
        assert!(image_rel_path(b"x", "exe").is_err(), "exe must be rejected");
        assert!(image_rel_path(b"x", "EXE").is_err(), "ext is case-insensitive");
        assert!(image_rel_path(b"x", "JPG").is_ok(), "uppercase is lowercased then accepted");
        assert!(image_rel_path(b"x", "webp").is_ok());
    }

    #[tokio::test]
    async fn failing_insert_leaves_no_file_and_no_tmp() {
        let base = unique_dir("fail-clean");
        let rel = image_rel_path(b"photo", "jpg").unwrap();
        let err = store_with(&base, &rel, b"photo", || async { Err("boom".to_string()) })
            .await
            .unwrap_err();
        assert!(err.contains("boom"), "{err}");
        assert!(!base.join(&rel).exists(), "file must be gone after a failed insert");
        assert!(!any_tmp(&base), "no .tmp scratch file may remain");
    }

    #[tokio::test]
    async fn failing_insert_keeps_a_preexisting_file() {
        let base = unique_dir("keep-shared");
        let rel = image_rel_path(b"shared", "jpg").unwrap();
        let target = base.join(&rel);
        std::fs::create_dir_all(target.parent().unwrap()).unwrap();
        std::fs::write(&target, b"already stored").unwrap();

        let err = store_with(&base, &rel, b"shared", || async { Err("boom".to_string()) })
            .await
            .unwrap_err();
        assert!(err.contains("boom"), "{err}");
        assert!(target.exists(), "a reused file must survive a failed insert");
        assert_eq!(std::fs::read(&target).unwrap(), b"already stored");
        assert!(!any_tmp(&base));
    }

    #[tokio::test]
    async fn good_insert_keeps_the_file() {
        let base = unique_dir("good");
        let rel = image_rel_path(b"shared", "jpg").unwrap();
        store_with(&base, &rel, b"shared", || async { Ok(()) }).await.unwrap();
        assert!(base.join(&rel).exists(), "file must exist after a good insert");
        assert_eq!(tokio::fs::read(base.join(&rel)).await.unwrap(), b"shared");
        assert!(!any_tmp(&base));
    }
}
