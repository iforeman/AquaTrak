use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};
use tauri::{Manager, AppHandle};
use serde::{Deserialize, Serialize};
use std::path::Path;

mod db_tuning;
mod documents;
mod image_store;

#[derive(Debug, Serialize, Deserialize)]
struct ReadingDraft {
    #[serde(default)]
    ammonia: Option<f64>,
    #[serde(default)]
    nitrite: Option<f64>,
    #[serde(default)]
    nitrate: Option<f64>,
    #[serde(default)]
    ph: Option<f64>,
    #[serde(default)]
    kh: Option<f64>,
    #[serde(default)]
    gh: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize)]
struct SpeciesResult {
    name: String,
    confidence: f64,
}

#[derive(Debug, Serialize, Deserialize)]
struct DiagnosisResult {
    condition: String,
    confidence: f64,
    #[serde(default, deserialize_with = "null_as_default", rename(serialize = "treatmentSteps"))]
    treatment_steps: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct TankDraft {
    #[serde(default)]
    litres_estimate: Option<f64>,
    #[serde(default)]
    filter_type: Option<String>,
    #[serde(default, deserialize_with = "null_as_default")]
    fish: Vec<String>,
    #[serde(default, deserialize_with = "null_as_default")]
    has_plants: bool,
}

fn null_as_default<'de, D, T>(d: D) -> Result<T, D::Error>
where
    D: serde::Deserializer<'de>,
    T: Default + Deserialize<'de>,
{
    Ok(Option::<T>::deserialize(d)?.unwrap_or_default())
}

pub(crate) const DB_URL: &str = "sqlite:app_aquatic.db";
const DEFAULT_OLLAMA: &str = "http://localhost:11434";
const DEFAULT_MODEL: &str = "qwen3.8:27b-mlx";
const STRIP_PROMPT: &str = "Extract the ammonia, nitrite, nitrate, ph, kh, and gh values from this test strip image. Output only valid JSON with no additional text or markdown. Format as a JSON object with these keys: {\"ammonia\": 0.25, \"nitrite\": 0.05, \"nitrate\": 15, \"ph\": 7.2, \"kh\": 4, \"gh\": 8}";

const SPECIES_PROMPT: &str = "Analyze this fish image and identify the species. Return the most likely species name only (like 'Neon Tetra', 'Betta', etc.) in strict JSON format as {\"name\": \"Species Name\", \"confidence\": 0.95}. Do not include any other text, just the JSON object.";

const DIAGNOSIS_PROMPT: &str = "Analyze this fish image for health issues and identify the condition. Return in strict JSON format with these keys: {\"condition\": \"disease name\", \"confidence\": 0.85, \"treatment_steps\": [\"step1\", \"step2\", \"step3\"]}. Do not include any other text, just the JSON object.";

const TANK_PROMPT: &str = "Analyze this photo of an aquarium tank. If you can, estimate its volume in litres; identify the filter type if visible; list the fish species you can see; and note whether live plants are present. Output only valid JSON with no additional text or markdown. Format as a JSON object with these keys: {\"litres_estimate\": 54.0, \"filter_type\": \"hang-on-back\", \"fish\": [\"neon tetra\", \"angelfish\"], \"has_plants\": true}. Use null for a value you cannot tell and an empty array when nothing is visible.";

pub(crate) fn extract_json(body: &str) -> Result<serde_json::Value, String> {
    let envelope: serde_json::Value =
        serde_json::from_str(body).map_err(|e| format!("Invalid JSON response: {}", e))?;
    if let Some(err) = envelope.get("error").and_then(|e| e.as_str()) {
        return Err(format!("Ollama error: {}", err));
    }
    let text = envelope
        .get("response")
        .and_then(|r| r.as_str())
        .ok_or_else(|| "No response field in JSON".to_string())?;
    let span = match (text.find(['{', '[']), text.rfind(['}', ']'])) {
        (Some(a), Some(b)) if a < b => &text[a..=b],
        _ => return Err(format!("Model did not return JSON: {}", text.trim())),
    };
    serde_json::from_str(span).map_err(|e| format!("Failed to parse result: {}", e))
}

fn parse_reading(body: &str) -> Result<ReadingDraft, String> {
    let r: ReadingDraft =
        serde_json::from_value(extract_json(body)?).map_err(|e| format!("Failed to parse result: {}", e))?;
    let sane = |v: Option<f64>, lo: f64, hi: f64| v.filter(|x| x.is_finite() && *x >= lo && *x <= hi);
    let mut r = r;
    r.ammonia = sane(r.ammonia, 0.0, 20.0);
    r.nitrite = sane(r.nitrite, 0.0, 20.0);
    r.nitrate = sane(r.nitrate, 0.0, 500.0);
    r.ph = sane(r.ph, 3.0, 10.0);
    r.kh = sane(r.kh, 0.0, 50.0);
    r.gh = sane(r.gh, 0.0, 60.0);
    if [r.ammonia, r.nitrite, r.nitrate, r.ph, r.kh, r.gh].iter().all(Option::is_none) {
        return Err("The model could not read any pad on this strip".to_string());
    }
    Ok(r)
}

fn unit_confidence(c: f64) -> f64 {
    let c = if c > 1.0 { c / 100.0 } else { c };
    c.clamp(0.0, 1.0)
}

fn parse_tank_draft(body: &str) -> Result<TankDraft, String> {
    let mut d: TankDraft =
        serde_json::from_value(extract_json(body)?).map_err(|e| format!("Failed to parse result: {}", e))?;
    d.litres_estimate = d.litres_estimate.filter(|l| l.is_finite() && *l >= 1.0 && *l <= 20000.0);
    Ok(d)
}

async fn generate(base_url: &str, model: &str, image_b64: &str, prompt: &str) -> Result<String, String> {
    if image_b64.len() > 30_000_000 {
        return Err("The picture is too large to analyse".to_string());
    }
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(600))
        .build()
        .map_err(|e| format!("Failed to start HTTP client: {}", e))?
        .post(format!("{}/api/generate", base_url))
        .json(&serde_json::json!({
            "model": model,
            "images": [image_b64],
            "prompt": prompt,
            "format": "json",
            "stream": false
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to send request (is Ollama running?): {}", e))?
        .text()
        .await
        .map_err(|e| format!("Failed to read response: {}", e))
}

async fn analyze(base_url: &str, model: &str, image_b64: &str, prompt: &str) -> Result<serde_json::Value, String> {
    extract_json(&generate(base_url, model, image_b64, prompt).await?)
}

#[derive(Deserialize)]
struct KitPad {
    param: String,
    #[serde(default)]
    order: i64,
    scale: Vec<KitStep>,
}

#[derive(Deserialize)]
struct KitStep {
    value: f64,
    hex: String,
}

fn build_strip_prompt(kit: Option<&str>) -> String {
    let mut prompt = String::from(STRIP_PROMPT);
    let Some(row) = kit.and_then(|k| serde_json::from_str::<serde_json::Value>(k).ok()) else {
        return prompt;
    };
    let pads_value = match row.get("pads_json") {
        Some(serde_json::Value::String(s)) => serde_json::from_str(s).ok(),
        Some(v) => Some(v.clone()),
        None => None,
    };
    let Some(mut pads) = pads_value.and_then(|v| serde_json::from_value::<Vec<KitPad>>(v).ok()) else {
        return prompt;
    };
    pads.sort_by_key(|p| p.order);
    let name = row.get("name").and_then(|n| n.as_str()).unwrap_or("this");
    prompt.push_str(&format!(
        "\n\nThe strip is the \"{name}\" kit. Its pads, in order from the handle, and the colour for each value:"
    ));
    for (i, pad) in pads.iter().enumerate() {
        let steps: Vec<String> = pad.scale.iter().map(|s| format!("{} = {}", s.value, s.hex)).collect();
        prompt.push_str(&format!("\n{}. {}: {}", i + 1, pad.param, steps.join(", ")));
    }
    prompt
}

async fn analyze_strip(base_url: &str, model: &str, image_b64: &str, kit: Option<&str>) -> Result<ReadingDraft, String> {
    let prompt = build_strip_prompt(kit);
    parse_reading(&generate(base_url, model, image_b64, &prompt).await?)
}

async fn analyze_tank(base_url: &str, model: &str, image_b64: &str) -> Result<TankDraft, String> {
    parse_tank_draft(&generate(base_url, model, image_b64, TANK_PROMPT).await?)
}

fn vision_model() -> String {
    std::env::var("OLLAMA_VISION_MODEL").unwrap_or_else(|_| DEFAULT_MODEL.to_string())
}

fn resolve_model(model: Option<String>) -> String {
    model
        .map(|m| m.trim().to_string())
        .filter(|m| !m.is_empty())
        .unwrap_or_else(vision_model)
}

#[tauri::command]
async fn analyze_test_strip(image_b64: String, kit_json: Option<String>, model: Option<String>) -> Result<ReadingDraft, String> {
    analyze_strip(DEFAULT_OLLAMA, &resolve_model(model), &image_b64, kit_json.as_deref()).await
}

#[tauri::command]
async fn identify_species(image_b64: String, model: Option<String>) -> Result<Vec<SpeciesResult>, String> {
    let result = analyze(DEFAULT_OLLAMA, &resolve_model(model), &image_b64, SPECIES_PROMPT).await?;
    
    parse_species(result)
}

fn parse_species(result: serde_json::Value) -> Result<Vec<SpeciesResult>, String> {
    let mut list = match serde_json::from_value::<SpeciesResult>(result.clone()) {
        Ok(one) => vec![one],
        Err(_) => serde_json::from_value::<Vec<SpeciesResult>>(result)
            .map_err(|e| format!("Failed to parse species result: {e}"))?,
    };
    list.retain(|s| !s.name.trim().is_empty());
    if list.is_empty() {
        return Err("The model did not identify a species".to_string());
    }
    for s in &mut list {
        s.confidence = unit_confidence(s.confidence);
    }
    Ok(list)
}

#[tauri::command]
async fn diagnose_fish(image_b64: String, model: Option<String>) -> Result<DiagnosisResult, String> {
    let result = analyze(DEFAULT_OLLAMA, &resolve_model(model), &image_b64, DIAGNOSIS_PROMPT).await?;
    
    let mut diagnosis = serde_json::from_value::<DiagnosisResult>(result)
        .map_err(|e| format!("Failed to parse diagnosis result: {}", e))?;
    diagnosis.confidence = unit_confidence(diagnosis.confidence);
    Ok(diagnosis)
}

#[tauri::command]
async fn analyze_tank_photo(image_b64: String, model: Option<String>) -> Result<TankDraft, String> {
    analyze_tank(DEFAULT_OLLAMA, &resolve_model(model), &image_b64).await
}

#[derive(Debug, Deserialize)]
pub(crate) struct Stmt {
    pub(crate) sql: String,
    #[serde(default)]
    pub(crate) params: Vec<serde_json::Value>,
}

pub(crate) async fn run_tx(pool: &sqlx::SqlitePool, stmts: &[Stmt]) -> Result<(), String> {
    let mut conn = pool.acquire().await.map_err(|e| format!("begin failed: {}", e))?;
    sqlx::query("BEGIN IMMEDIATE")
        .execute(&mut *conn)
        .await
        .map_err(|e| format!("begin failed: {}", e))?;
    match run_stmts(&mut conn, stmts).await {
        Ok(()) => {
            if let Err(e) = sqlx::query("COMMIT").execute(&mut *conn).await {
                let _ = sqlx::query("ROLLBACK").execute(&mut *conn).await;
                return Err(format!("commit failed: {}", e));
            }
            Ok(())
        }
        Err(e) => {
            let _ = sqlx::query("ROLLBACK").execute(&mut *conn).await;
            Err(e)
        }
    }
}

async fn run_stmts(conn: &mut sqlx::SqliteConnection, stmts: &[Stmt]) -> Result<(), String> {
    for (idx, s) in stmts.iter().enumerate() {
        let mut q = sqlx::query(&s.sql);
        for p in &s.params {
            q = match p {
                serde_json::Value::Null => q.bind(None::<String>),
                serde_json::Value::Bool(b) => q.bind(*b),
                serde_json::Value::Number(n) => match n.as_i64() {
                    Some(i) => q.bind(i),
                    None => q.bind(n.as_f64()),
                },
                serde_json::Value::String(t) => q.bind(t.clone()),
                other => q.bind(other.to_string()),
            };
        }
        q.execute(&mut *conn).await.map_err(|e| {
            eprintln!("run_tx: statement {idx} failed: {e}; sql: {}", s.sql);
            format!("statement {idx} failed: {e}")
        })?;
    }
    Ok(())
}

#[tauri::command]
async fn run_transaction(
    db: tauri::State<'_, tauri_plugin_sql::DbInstances>,
    statements: Vec<Stmt>,
) -> Result<(), String> {
    let instances = db.0.read().await;
    match instances.get(DB_URL) {
        Some(tauri_plugin_sql::DbPool::Sqlite(pool)) => run_tx(pool, &statements).await,
        _ => Err("The database is not open yet".to_string()),
    }
}

#[derive(Debug, serde::Serialize)]
pub struct ReadingPoint {
    pub date_iso: String,
    pub nitrite: Option<f64>,
    pub nitrate: Option<f64>,
    pub ph: Option<f64>,
    pub gh: Option<f64>,
    pub kh: Option<f64>,
    pub conductivity: Option<f64>,
    pub co2: Option<f64>,
    pub ammonia: Option<f64>,
    pub temperature: Option<f64>,
    pub tds: Option<f64>,
    pub phosphate: Option<f64>,
    pub iron: Option<f64>,
    pub calcium: Option<f64>,
    pub magnesium: Option<f64>,
    pub copper: Option<f64>,
    pub oxygen: Option<f64>,
    pub salinity: Option<f64>,
    pub iodine: Option<f64>,
}

async fn series(pool: &sqlx::SqlitePool, tank_id: &str, from_iso: &str) -> Result<Vec<ReadingPoint>, String> {
    use sqlx::Row;
    let rows = sqlx::query(
        r#"
        SELECT date_iso, nitrite, nitrate, ph, gh, kh, conductivity, co2, ammonia, temperature, tds,
          phosphate, iron, calcium, magnesium, copper, oxygen, salinity, iodine
        FROM water_readings
        WHERE tank_id = ? AND date_iso >= ?
        ORDER BY date_iso, tested_at, id
        "#,
    )
    .bind(tank_id)
    .bind(from_iso)
    .fetch_all(pool)
    .await
    .map_err(|e| format!("series query failed: {e}"))?;

    let mut out = Vec::with_capacity(rows.len());
    for row in rows {
        out.push(ReadingPoint {
            date_iso: row.try_get::<String, _>("date_iso").map_err(|e| format!("date_iso: {e}"))?,
            nitrite: row.try_get::<Option<f64>, _>("nitrite").map_err(|e| format!("nitrite: {e}"))?,
            nitrate: row.try_get::<Option<f64>, _>("nitrate").map_err(|e| format!("nitrate: {e}"))?,
            ph: row.try_get::<Option<f64>, _>("ph").map_err(|e| format!("ph: {e}"))?,
            gh: row.try_get::<Option<f64>, _>("gh").map_err(|e| format!("gh: {e}"))?,
            kh: row.try_get::<Option<f64>, _>("kh").map_err(|e| format!("kh: {e}"))?,
            conductivity: row.try_get::<Option<f64>, _>("conductivity").map_err(|e| format!("conductivity: {e}"))?,
            co2: row.try_get::<Option<f64>, _>("co2").map_err(|e| format!("co2: {e}"))?,
            ammonia: row.try_get::<Option<f64>, _>("ammonia").map_err(|e| format!("ammonia: {e}"))?,
            temperature: row.try_get::<Option<f64>, _>("temperature").map_err(|e| format!("temperature: {e}"))?,
            tds: row.try_get::<Option<f64>, _>("tds").map_err(|e| format!("tds: {e}"))?,
            phosphate: row.try_get::<Option<f64>, _>("phosphate").map_err(|e| format!("phosphate: {e}"))?,
            iron: row.try_get::<Option<f64>, _>("iron").map_err(|e| format!("iron: {e}"))?,
            calcium: row.try_get::<Option<f64>, _>("calcium").map_err(|e| format!("calcium: {e}"))?,
            magnesium: row.try_get::<Option<f64>, _>("magnesium").map_err(|e| format!("magnesium: {e}"))?,
            copper: row.try_get::<Option<f64>, _>("copper").map_err(|e| format!("copper: {e}"))?,
            oxygen: row.try_get::<Option<f64>, _>("oxygen").map_err(|e| format!("oxygen: {e}"))?,
            salinity: row.try_get::<Option<f64>, _>("salinity").map_err(|e| format!("salinity: {e}"))?,
            iodine: row.try_get::<Option<f64>, _>("iodine").map_err(|e| format!("iodine: {e}"))?,
        });
    }
    Ok(out)
}

#[tauri::command]
async fn reading_series(
    db: tauri::State<'_, tauri_plugin_sql::DbInstances>,
    tank_id: String,
    from_iso: String,
) -> Result<Vec<ReadingPoint>, String> {
    let instances = db.0.read().await;
    match instances.get(DB_URL) {
        Some(tauri_plugin_sql::DbPool::Sqlite(pool)) => series(pool, &tank_id, &from_iso).await,
        _ => Err("The database is not open yet".to_string()),
    }
}

fn install_images(src: &Path, dst: &Path, exts: &[&str]) -> std::io::Result<usize> {
    std::fs::create_dir_all(dst)?;
    let mut copied = 0usize;
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let name = entry.file_name();
        let name = name.to_string_lossy();
        let lower = name.to_lowercase();
        if !exts.iter().any(|ext| lower.ends_with(*ext)) {
            continue;
        }
        let from = entry.path();
        let to = dst.join(&*name);
        let dest_meta = std::fs::metadata(&to).ok();
        let src_meta = match std::fs::metadata(&from) {
            Ok(m) => m,
            Err(e) => {
                return Err(std::io::Error::other(format!(
                    "read {} failed: {}",
                    from.display(),
                    e
                )))
            }
        };
        if let Some(d) = &dest_meta {
            let same_size = d.len() == src_meta.len();
            let src_newer = match (src_meta.modified(), d.modified()) {
                (Ok(s), Ok(dm)) => s > dm,
                _ => false,
            };
            if same_size && !src_newer {
                continue;
            }
        }
        if let Err(e) = std::fs::copy(&from, &to) {
            return Err(std::io::Error::other(format!(
                "copy {} -> {} failed: {e}",
                from.display(),
                to.display()
            )));
        }
        copied += 1;
    }
    Ok(copied)
}

#[tauri::command]
async fn install_species_images(app: AppHandle) -> Result<String, String> {
    let src = app
        .path()
        .resource_dir()
        .map_err(|e| format!("resource_dir() failed: {}", e))?
        .join("species-images");
    let dst = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir() failed: {}", e))?
        .join("species-images");
    let (src2, dst2) = (src.clone(), dst.clone());
    let n = tauri::async_runtime::spawn_blocking(move || install_images(&src2, &dst2, &["webp"]))
        .await
        .map_err(|e| format!("install_images task failed: {}", e))?
        .map_err(|e| format!("install_images failed: {}", e))?;
    eprintln!("install_species_images: copied {n} file(s) -> {}", dst.display());
    Ok(dst.to_string_lossy().into_owned())
}

#[tauri::command]
async fn install_plant_images(app: AppHandle) -> Result<String, String> {
    let src = app
        .path()
        .resource_dir()
        .map_err(|e| format!("resource_dir() failed: {}", e))?
        .join("plant-images");
    let dst = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir() failed: {}", e))?
        .join("plant-images");
    let (src2, dst2) = (src.clone(), dst.clone());
    let n = tauri::async_runtime::spawn_blocking(move || install_images(&src2, &dst2, &["webp"]))
        .await
        .map_err(|e| format!("install_images task failed: {}", e))?
        .map_err(|e| format!("install_images failed: {}", e))?;
    eprintln!("install_plant_images: copied {n} file(s) -> {}", dst.display());
    Ok(dst.to_string_lossy().into_owned())
}

fn fit_in_area(win: (i32, i32, u32, u32), area: (i32, i32, u32, u32)) -> Option<(i32, i32, u32, u32)> {
    let (ax, ay, aw, ah) = area;
    let (w, h) = (win.2.min(aw), win.3.min(ah));
    let x = win.0.clamp(ax, ax + (aw - w) as i32);
    let y = win.1.clamp(ay, ay + (ah - h) as i32);
    let out = (x, y, w, h);
    (out != win).then_some(out)
}

fn fit_window_to_screen<R: tauri::Runtime>(win: &tauri::WebviewWindow<R>) {
    let (Ok(Some(mon)), Ok(pos), Ok(size), Ok(inner)) =
        (win.current_monitor(), win.outer_position(), win.outer_size(), win.inner_size())
    else {
        return;
    };
    let wa = mon.work_area();
    let area = (wa.position.x, wa.position.y, wa.size.width, wa.size.height);
    if size.width <= wa.size.width && size.height <= wa.size.height {
        return;
    }
    if let Some((x, y, w, h)) = fit_in_area((pos.x, pos.y, size.width, size.height), area) {
        let frame = (size.width - inner.width, size.height - inner.height);
        let _ = win.set_size(tauri::PhysicalSize::new(w - frame.0, h - frame.1));
        let _ = win.set_position(tauri::PhysicalPosition::new(x, y));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "init schema",
            sql: include_str!("../migrations/0001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "settings table",
            sql: include_str!("../migrations/0002_settings.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "species_images table",
            sql: include_str!("../migrations/0003_species_images.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "tap_readings table",
            sql: include_str!("../migrations/0004_tap.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "cost + supplier provenance on inventory; suppliers/expense_categories/removal_reasons/removals",
            sql: include_str!("../migrations/0005_costs_suppliers.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "strip_kits table",
            sql: include_str!("../migrations/0006_strip_kits.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 7,
            description: "scapes table",
            sql: include_str!("../migrations/0007_scapes.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 8,
            description: "nullable water readings",
            sql: include_str!("../migrations/0008_nullable_readings.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 9,
            description: "supplies cost + provenance",
            sql: include_str!("../migrations/0009_supplies_cost.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 10,
            description: "reading conductivity + co2",
            sql: include_str!("../migrations/0010_reading_conductivity_co2.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 11,
            description: "covering index for the chart series",
            sql: include_str!("../migrations/0011_reading_series_index.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 12,
            description: "tank detail columns",
            sql: include_str!("../migrations/0012_tank_details.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 13,
            description: "budget items + entries",
            sql: include_str!("../migrations/0013_budget.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 14,
            description: "storeroom and pantry",
            sql: include_str!("../migrations/0014_storeroom_pantry.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 15,
            description: "catalogue kits to custom kits",
            sql: include_str!("../migrations/0015_catalogue_kits.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 16,
            description: "custom kit volumes",
            sql: include_str!("../migrations/0016_custom_kit_volumes.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 17,
            description: "more readings",
            sql: include_str!("../migrations/0017_more_readings.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 18,
            description: "fertiliser",
            sql: include_str!("../migrations/0018_fertiliser.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 19,
            description: "care repeat",
            sql: include_str!("../migrations/0019_care_repeat.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 20,
            description: "sexes and qty",
            sql: include_str!("../migrations/0020_sexes_qty.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 21,
            description: "my species",
            sql: include_str!("../migrations/0021_my_species.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 22,
            description: "equipment specs",
            sql: include_str!("../migrations/0022_equipment_specs.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 23,
            description: "specimen photos and edits",
            sql: include_str!("../migrations/0023_specimen_extras.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 24,
            description: "water test time, notes and event tags",
            sql: include_str!("../migrations/0024_reading_notes.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 25,
            description: "tank_id indexes",
            sql: include_str!("../migrations/0025_tank_id_indexes.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 26,
            description: "reading index by test time, covering every trend parameter",
            sql: include_str!("../migrations/0026_reading_index_all_params.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 27,
            description: "KH range for My species",
            sql: include_str!("../migrations/0027_my_species_kh.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 28,
            description: "accounting: customers, invoices",
            sql: include_str!("../migrations/0028_accounting.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 29,
            description: "breeding and propagation",
            sql: include_str!("../migrations/0029_breeding.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 30,
            description: "breeding reports",
            sql: include_str!("../migrations/0030_breeding_reports.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 31,
            description: "breeding project scientific name",
            sql: include_str!("../migrations/0031_breeding_scientific_name.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 32,
            description: "hobby finances: rules, imports, budgets, contact log, invoice lines",
            sql: include_str!("../migrations/0032_hobby_finance.sql"),
            kind: MigrationKind::Up,
        },
    ];

    let builder = tauri::Builder::default();
    #[cfg(all(debug_assertions, feature = "devtools"))]
    let builder = builder.plugin(
        tauri_plugin_mcp_bridge::Builder::new()
            .bind_address("127.0.0.1")
            .build(),
    );
    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(
            SqlBuilder::default()
                .add_migrations(DB_URL, migrations)
                .build(),
        )
        .setup(|app| {
            #[cfg(all(debug_assertions, feature = "devtools"))]
            app.add_capability(include_str!("../devtools-capability.json"))?;
            if let Some(win) = app.get_webview_window("main") {
                let w2 = win.clone();
                win.on_window_event(move |e| {
                    if matches!(e, tauri::WindowEvent::Resized(_)) {
                        fit_window_to_screen(&w2);
                    }
                });
                fit_window_to_screen(&win);
            }
            tauri::async_runtime::block_on(async {
                let path = app.path().app_config_dir()?.join("app_aquatic.db");
                let pool = db_tuning::tuned_pool(&path).await?;
                let state = app.state::<tauri_plugin_sql::DbInstances>();
                let mut lock = state.0.write().await;
                if let Some(tauri_plugin_sql::DbPool::Sqlite(old)) =
                    lock.insert(DB_URL.to_string(), tauri_plugin_sql::DbPool::Sqlite(pool))
                {
                    old.close().await;
                }
                db_tuning::spawn_maintenance(app.handle().clone());
                Ok::<(), Box<dyn std::error::Error>>(())
            })
        })
        .invoke_handler(tauri::generate_handler![
            analyze_test_strip,
            identify_species,
            diagnose_fish,
            analyze_tank_photo,
            install_species_images,
            install_plant_images,
            run_transaction,
            reading_series,
            image_store::add_photo_event,
            documents::store_document,
            documents::read_invoice,
            image_store::add_specimen_photo,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    #[test]
    fn restored_window_is_pulled_onto_the_screen() {
        let screen = (0, 50, 3840, 2110);
        assert_eq!(fit_in_area((100, 100, 1600, 1200), screen), None);
        assert_eq!(fit_in_area((0, 50, 5060, 2400), screen), Some((0, 50, 3840, 2110)));
        assert_eq!(fit_in_area((3000, 100, 1600, 1200), screen), Some((2240, 100, 1600, 1200)));
        assert_eq!(fit_in_area((-2000, 100, 1600, 1200), (-2560, 0, 2560, 1440)), None);
    }

    fn envelope(response: &str) -> String {
        serde_json::json!({ "response": response }).to_string()
    }

    #[test]
    fn parses_clean_json() {
        let r = parse_reading(&envelope(r#"{"ammonia":0.25,"nitrite":0,"nitrate":20,"ph":7.2,"kh":4,"gh":8}"#)).unwrap();
        assert_eq!((r.ammonia, r.nitrate, r.ph, r.gh), (Some(0.25), Some(20.0), Some(7.2), Some(8.0)));
    }

    #[test]
    fn parses_fenced_json() {
        let r = parse_reading(&envelope("```json\n{\"ammonia\":0,\"nitrite\":0,\"nitrate\":5,\"ph\":6.8,\"kh\":3,\"gh\":6}\n```")).unwrap();
        assert_eq!(r.ph, Some(6.8));
    }

    #[test]
    fn prose_is_an_error() {
        let e = parse_reading(&envelope("I cannot see a test strip in this image.")).unwrap_err();
        assert!(e.contains("did not return JSON"), "{e}");
    }

    #[test]
    fn missing_pads_are_none_but_no_pads_is_an_error() {
        let r = parse_reading(&envelope(r#"{"ammonia":0,"nitrite":0,"nitrate":10,"ph":7,"kh":4,"gh":null}"#)).unwrap();
        assert_eq!((r.ph, r.gh), (Some(7.0), None));
        let r = parse_reading(&envelope(r#"{"ammonia":0,"ph":7}"#)).unwrap();
        assert_eq!((r.ammonia, r.kh), (Some(0.0), None));
        assert!(parse_reading(&envelope(r#"{"ammonia":null}"#)).is_err());
        assert!(parse_reading(&envelope("{}")).is_err());
    }

    #[tokio::test]
    async fn run_tx_is_all_or_nothing() {
        let pool = sqlx::sqlite::SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        let stmt = |sql: &str, params: Vec<serde_json::Value>| Stmt { sql: sql.to_string(), params };
        run_tx(&pool, &[stmt("CREATE TABLE t (id TEXT, n INTEGER, x REAL, note TEXT)", vec![])]).await.unwrap();
        run_tx(&pool, &[stmt(
            "INSERT INTO t VALUES ($1, $2, $3, $4)",
            vec!["a".into(), 1.into(), 2.5.into(), serde_json::Value::Null],
        )]).await.unwrap();

        let err = run_tx(&pool, &[
            stmt("DELETE FROM t", vec![]),
            stmt("INSERT INTO nope VALUES (1)", vec![]),
        ]).await.unwrap_err();
        assert!(err.contains("nope") && err.starts_with("statement 1 failed"), "{err}");
        assert!(!err.contains("INSERT INTO"), "SQL text must not reach the UI: {err}");

        let (n, x, note): (i64, f64, Option<String>) =
            sqlx::query_as("SELECT n, x, note FROM t WHERE id = 'a'").fetch_one(&pool).await.unwrap();
        assert_eq!((n, x, note), (1, 2.5, None));
    }

    #[allow(clippy::type_complexity)]
    async fn insert_reading(
        pool: &sqlx::SqlitePool,
        (id, tank, date, nitrite, nitrate, ph, gh, kh, conductivity, co2, ammonia, temperature, tds):
            (i64, &str, &str, Option<f64>, Option<f64>, Option<f64>, Option<f64>, Option<f64>, Option<f64>, Option<f64>, Option<f64>, Option<f64>, Option<f64>),
    ) {
        sqlx::query(
            "INSERT INTO water_readings \
             (id, tank_id, date_iso, nitrite, nitrate, ph, gh, kh, conductivity, co2, ammonia, temperature, tds) \
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
        )
        .bind(id).bind(tank).bind(date)
        .bind(nitrite).bind(nitrate).bind(ph).bind(gh).bind(kh)
        .bind(conductivity).bind(co2).bind(ammonia).bind(temperature).bind(tds)
        .execute(pool)
        .await
        .unwrap();
    }

    #[tokio::test]
    async fn series_is_oldest_first_and_only_that_tank() {
        let pool = sqlx::sqlite::SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();

        sqlx::query("CREATE TABLE water_readings (\
            id INTEGER PRIMARY KEY, tank_id TEXT NOT NULL, date_iso TEXT NOT NULL, \
            nitrite REAL, nitrate REAL, ph REAL, gh REAL, kh REAL, conductivity REAL, \
            co2 REAL, ammonia REAL, temperature REAL, tds REAL, phosphate REAL, iron REAL, calcium REAL, \
            magnesium REAL, copper REAL, oxygen REAL, salinity REAL, iodine REAL, tested_at TEXT)")
            .execute(&pool)
            .await
            .unwrap();

        insert_reading(&pool, (1, "a", "2026-01-01", Some(0.0), Some(2.0), None, Some(4.0), Some(3.0), Some(500.0), Some(5.0), Some(0.0), Some(24.0), Some(500.0))).await;
        insert_reading(&pool, (2, "a", "2026-01-03", None, Some(10.0), Some(7.0), Some(8.0), Some(4.0), Some(600.0), Some(10.0), Some(0.0), Some(25.0), Some(600.0))).await;
        insert_reading(&pool, (3, "b", "2026-01-02", Some(0.0), Some(99.0), Some(8.0), Some(9.0), Some(5.0), Some(700.0), Some(15.0), Some(0.1), Some(26.0), Some(700.0))).await;

        insert_reading(&pool, (4, "a", "2026-01-03", None, Some(9.0), None, None, None, None, None, None, None, None)).await;
        sqlx::query("UPDATE water_readings SET tested_at = '18:00', iron = 0.1 WHERE id = 2").execute(&pool).await.unwrap();
        sqlx::query("UPDATE water_readings SET tested_at = '08:00' WHERE id = 4").execute(&pool).await.unwrap();

        let pts = series(&pool, "a", "2025-12-01").await.unwrap();
        assert_eq!(pts.len(), 3, "only tank a's rows");
        assert_eq!(pts[0].date_iso, "2026-01-01", "oldest first");
        assert_eq!(pts[1].nitrate, Some(9.0), "same day: earlier test time first");
        assert_eq!(pts[2].nitrate, Some(10.0));
        assert_eq!(pts[0].ph, None, "a null pad is a gap, not 0");
        assert_eq!((pts[2].iron, pts[1].iron), (Some(0.1), None), "ad-hoc tests are in the series");
    }

    #[test]
    fn species_and_confidence_are_normalised() {
        let one = parse_species(serde_json::json!({"name":"Betta","confidence":85})).unwrap();
        assert_eq!((one.len(), one[0].confidence), (1, 0.85));
        let many = parse_species(serde_json::json!([
            {"name":"Neon Tetra","confidence":0.9},{"name":"Cardinal Tetra","confidence":120}
        ])).unwrap();
        assert_eq!((many[0].confidence, many[1].confidence), (0.9, 1.0));
        assert!(parse_species(serde_json::json!({"species":"x"})).is_err());
        assert_eq!(unit_confidence(-0.2), 0.0);
    }

    #[test]
    fn parse_tank_draft_full() {
        let d = parse_tank_draft(&envelope(
            r#"{"litres_estimate":54.5,"filter_type":"hang-on-back","fish":["neon tetra","angelfish"],"has_plants":true}"#,
        )).unwrap();
        assert_eq!(d.litres_estimate, Some(54.5));
        assert_eq!(d.filter_type.as_deref(), Some("hang-on-back"));
        assert_eq!(d.fish, vec!["neon tetra".to_string(), "angelfish".to_string()]);
        assert!(d.has_plants);
    }

    #[test]
    fn parse_tank_draft_drops_an_absurd_volume() {
        let d = parse_tank_draft(&envelope(r#"{"litres_estimate":-5,"fish":[]}"#)).unwrap();
        assert_eq!(d.litres_estimate, None);
        let d = parse_tank_draft(&envelope(r#"{"litres_estimate":5000000,"fish":[]}"#)).unwrap();
        assert_eq!(d.litres_estimate, None);
    }

    #[test]
    fn parse_reading_drops_implausible_values() {
        let r = parse_reading(&envelope(r#"{"ph":72,"nitrate":-3,"kh":6}"#)).unwrap();
        assert_eq!((r.ph, r.nitrate, r.kh), (None, None, Some(6.0)));
        assert!(parse_reading(&envelope(r#"{"ph":72}"#)).is_err());
    }

    #[test]
    fn parse_tank_draft_missing_fields_default() {
        let d = parse_tank_draft(&envelope(r#"{"fish":["guppy"]}"#)).unwrap();
        assert_eq!(d.litres_estimate, None);
        assert_eq!(d.filter_type, None);
        assert_eq!(d.fish, vec!["guppy".to_string()]);
        assert!(!d.has_plants);
    }

    #[test]
    fn parse_tank_draft_garbage_is_an_error() {
        let e = parse_tank_draft(&envelope("I can only see water, no readable tank details.")).unwrap_err();
        assert!(e.contains("did not return JSON"), "{e}");
    }

    #[test]
    fn ollama_error_is_surfaced() {
        let e = parse_reading(r#"{"error":"model 'qwen2.5-vl:7b' not found"}"#).unwrap_err();
        assert!(e.contains("not found"), "{e}");
    }

    async fn fake_ollama(reply: &'static str) -> (String, tokio::task::JoinHandle<String>) {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut req = Vec::new();
            let mut buf = [0u8; 4096];
            while !String::from_utf8_lossy(&req).trim_end().ends_with('}') {
                let n = sock.read(&mut buf).await.unwrap();
                req.extend_from_slice(&buf[..n]);
            }
            let body = envelope(reply);
            let resp = format!("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
            sock.write_all(resp.as_bytes()).await.unwrap();
            String::from_utf8_lossy(&req).to_string()
        });
        (url, server)
    }

    #[tokio::test]
    async fn round_trip_against_fake_ollama() {
        let (url, server) = fake_ollama(r#"{"ammonia":0.5,"nitrite":0.1,"nitrate":10,"ph":7.6,"kh":5,"gh":9}"#).await;

        let r = analyze_strip(&url, "test-model", "QUJD", None).await.unwrap();
        assert_eq!((r.ammonia, r.kh), (Some(0.5), Some(5.0)));

        let req = server.await.unwrap();
        assert!(req.starts_with("POST /api/generate"), "{req}");
        assert!(req.contains(r#""model":"test-model""#) && req.contains(r#""images":["QUJD"]"#), "{req}");
    }

    #[tokio::test]
    async fn tank_photo_round_trip_against_fake_ollama() {
        let (url, server) = fake_ollama(r#"{"litres_estimate":120,"filter_type":null,"fish":["guppy"],"has_plants":null}"#).await;

        let d = analyze_tank(&url, "tank-model", "QUJD").await.unwrap();
        assert_eq!(d.litres_estimate, Some(120.0));
        assert_eq!(d.filter_type, None);
        assert_eq!(d.fish, vec!["guppy".to_string()]);
        assert!(!d.has_plants);

        let req = server.await.unwrap();
        assert!(req.contains(r#""model":"tank-model""#) && req.contains("aquarium tank"), "{req}");
    }

    #[test]
    fn parse_tank_draft_nulls_mean_unknown() {
        let d = parse_tank_draft(&envelope(
            r#"{"litres_estimate":null,"filter_type":null,"fish":null,"has_plants":null}"#,
        )).unwrap();
        assert_eq!((d.litres_estimate, d.filter_type, d.fish.len(), d.has_plants), (None, None, 0, false));
    }

    #[test]
    fn resolve_model_prefers_a_non_blank_arg() {
        assert_eq!(resolve_model(Some(" my-vision:7b ".into())), "my-vision:7b");
        assert_eq!(resolve_model(Some("  ".into())), vision_model());
        assert_eq!(resolve_model(None), vision_model());
    }

    #[test]
    fn diagnosis_reads_snake_case_and_sends_camel_case() {
        let d: DiagnosisResult = serde_json::from_str(
            r#"{"condition":"ich","confidence":0.9,"treatment_steps":["raise temp"]}"#,
        ).unwrap();
        let out = serde_json::to_value(&d).unwrap();
        assert_eq!(out["treatmentSteps"][0], "raise temp");
        assert!(out.get("treatment_steps").is_none());
    }

    #[tokio::test]
    async fn ollama_down_is_an_error() {
        let e = analyze_strip("http://127.0.0.1:1", "m", "QUJD", None).await.unwrap_err();
        assert!(e.contains("is Ollama running"), "{e}");
    }

    #[tokio::test]
    #[ignore]
    async fn live_strip_read() {
        use base64::Engine;
        let path = std::env::var("STRIP_IMAGE").unwrap_or_else(|_| "tests/strip.png".into());
        let img = std::fs::read(&path).expect("STRIP_IMAGE not readable");
        let b64 = base64::engine::general_purpose::STANDARD.encode(img);
        let r = analyze_strip(DEFAULT_OLLAMA, &vision_model(), &b64, None).await.unwrap();
        println!("{r:?}");
        assert!(r.ph.is_some_and(|ph| ph > 4.0 && ph < 10.0), "implausible pH {r:?}");
    }

    #[test]
    fn strip_prompt_has_kit_text_only_when_given() {
        let kit = r##"{
            "id": "generic-6in1",
            "name": "Generic 6-in-1",
            "pads_json": "[{\"param\":\"nitrite\",\"order\":2,\"scale\":[{\"value\":0,\"hex\":\"#fdf6e3\"},{\"value\":5,\"hex\":\"#d33682\"}]},{\"param\":\"ammonia\",\"order\":1,\"scale\":[{\"value\":0.5,\"hex\":\"#2aa198\"}]}]",
            "created_at": "2026-01-01T00:00:00Z"
        }"##;
        let with = build_strip_prompt(Some(kit));
        assert!(with.contains("Generic 6-in-1"), "{with}");
        assert!(with.contains("1. ammonia: 0.5 = #2aa198"), "{with}");
        assert!(with.contains("2. nitrite: 0 = #fdf6e3, 5 = #d33682"), "{with}");

        let arr = r##"{"name":"K","pads_json":[{"param":"ph","order":1,"scale":[{"value":7.0,"hex":"#ffaa00"}]}]}"##;
        assert!(build_strip_prompt(Some(arr)).contains("1. ph: 7 = #ffaa00"));

        assert_eq!(build_strip_prompt(Some("not json")), STRIP_PROMPT);

        let none = build_strip_prompt(None);
        assert_eq!(none, STRIP_PROMPT, "no kit must yield the base prompt");
    }

    #[test]
    fn install_images_copies_webp_and_is_idempotent() {
        let base = std::env::temp_dir().join(format!(
            "app_aquatic_install_{}_{:?}",
            std::process::id(),
            std::thread::current().id()
        ));
        let src = base.join("src");
        let dst = base.join("dst");
        std::fs::create_dir_all(&src).unwrap();
        std::fs::write(src.join("neon-tetra.webp"), b"\x00\x01\x02WEBP").unwrap();
        std::fs::write(src.join("guppy.webp"), b"ABCDEF").unwrap();
        std::fs::write(src.join("notes.txt"), b"not an image").unwrap();

        assert_eq!(install_images(&src, &dst, &["webp"]).unwrap(), 2);
        assert!(dst.join("neon-tetra.webp").exists());
        assert!(dst.join("guppy.webp").exists());
        assert!(!dst.join("notes.txt").exists(), ".txt must not be copied");

        assert_eq!(install_images(&src, &dst, &["webp"]).unwrap(), 0);

        std::fs::write(src.join("guppy.webp"), b"ABCDEFGHIJKL").unwrap();
        assert_eq!(install_images(&src, &dst, &["webp"]).unwrap(), 1);
        assert_eq!(std::fs::read(dst.join("guppy.webp")).unwrap(), b"ABCDEFGHIJKL");

        std::fs::write(src.join("guppy.webp"), b"ZZZZZZZZZZZZ").unwrap();
        let newer = std::time::SystemTime::now() + std::time::Duration::from_secs(60);
        std::fs::OpenOptions::new().write(true).open(src.join("guppy.webp")).unwrap()
            .set_modified(newer).unwrap();
        assert_eq!(install_images(&src, &dst, &["webp"]).unwrap(), 1);
        assert_eq!(std::fs::read(dst.join("guppy.webp")).unwrap(), b"ZZZZZZZZZZZZ");

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn install_images_copy_error_keeps_the_io_cause() {
        let base = std::env::temp_dir().join(format!("app_aquatic_copyerr_{}", std::process::id()));
        let (src, dst) = (base.join("src"), base.join("dst"));
        std::fs::create_dir_all(&src).unwrap();
        std::fs::create_dir_all(dst.join("a.webp")).unwrap();
        std::fs::write(src.join("a.webp"), b"x").unwrap();
        let e = install_images(&src, &dst, &["webp"]).unwrap_err().to_string();
        assert!(e.contains("failed: ") && !e.ends_with("failed: "), "{e}");
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn parse_species_rejects_empty_and_nameless() {
        assert!(parse_species(serde_json::json!([])).is_err());
        assert!(parse_species(serde_json::json!({"name": "  ", "confidence": 0.5})).is_err());
        let ok = parse_species(serde_json::json!([{"name": "", "confidence": 1}, {"name": "guppy", "confidence": 0.8}])).unwrap();
        assert_eq!(ok.len(), 1);
    }

    #[test]
    fn diagnosis_missing_or_null_steps_default_to_empty() {
        let d: DiagnosisResult = serde_json::from_str(r#"{"condition":"ich","confidence":0.9}"#).unwrap();
        assert!(d.treatment_steps.is_empty());
        let d: DiagnosisResult = serde_json::from_str(r#"{"condition":"ich","confidence":0.9,"treatment_steps":null}"#).unwrap();
        assert!(d.treatment_steps.is_empty());
    }

    #[test]
    fn applied_migrations_are_unchanged() {
        use sha2::{Digest, Sha384};
        let pinned = [
            (include_str!("../migrations/0001_init.sql"), "668e42633b9e2bb0dd4f73f7a7cc979ff6720c51db37720bce5253281d922520257a74c1f5cc3dc43d16963e2802f72b"),
            (include_str!("../migrations/0002_settings.sql"), "670ebac40898197bad0d1908b25d388a18dc604f49c3b0429d420da745d00acef50ec69050e71fac953f05111b91045f"),
            (include_str!("../migrations/0003_species_images.sql"), "95e1b41190a25ffe9e78bf12228167be0f71694cb6d7f3f01ca29f482394056122b1de21775e424fe1a38765cc4ef23e"),
            (include_str!("../migrations/0004_tap.sql"), "0c0b300908ededd847a98d8e18ddcdec8faab8943b2e41ee0c715f32ea977679ceddd5612703b5f98219d06dff229524"),
            (include_str!("../migrations/0005_costs_suppliers.sql"), "4c2fbdd270a0d993130327125f293762b0e4f9120c3f4e915f99a73a297bd2713c5d36af9aa6ebde6876834a503f3fee"),
            (include_str!("../migrations/0006_strip_kits.sql"), "5f8b1b3885fc203af6b5c3046d1479622cf240601bf4544c878a365da8bbba6651f647792ac94687e3ff25bd786f300b"),
            (include_str!("../migrations/0007_scapes.sql"), "387d24dd812e50b54235a809c2564ebffdcdf1e213b8300ca9e096ed212e260acf07b49159460b29ef3dc0a5c7ea45d4"),
            (include_str!("../migrations/0008_nullable_readings.sql"), "1ba22fc1f2bd3c24118f0f2b9c854b7ad61eaaa1ebda60b0b9a03cc22b2ed5f90655842e3c829903c497b1a01ecadf9a"),
            (include_str!("../migrations/0009_supplies_cost.sql"), "88b4f5d2673e79345a4c2b05a3c2fe87dd2e78b56548f105dfb92de474094636d0c6ce4a4438a4224fe6d646a3dce4e3"),
            (include_str!("../migrations/0010_reading_conductivity_co2.sql"), "8c1a18b899cad3f656c0521fad5beb2218d5b235585319e015a0730892bc85a1d6f715c3e56d1143cfa55eee62e24af8"),
            (include_str!("../migrations/0011_reading_series_index.sql"), "ec6312408d0f3edcd0c7ddbdd8413dec8a81fcc068536352f83617a4620bd6705206c12a21f57fb9b43abdff507ff1d9"),
            (include_str!("../migrations/0012_tank_details.sql"), "420335ca23159dc804cacacd2944f9bc25c39f58d9ab4c6d4a7ffc0c47c7b20c7acc81a7273608e5d3aca311c7cb20b8"),
            (include_str!("../migrations/0013_budget.sql"), "ba0bea8a3e98121657e5afc2b82bc31718f82e5fc70cf9293018ce338fa5aad0d9391ff1573a131b6bc59990e60edef8"),
            (include_str!("../migrations/0014_storeroom_pantry.sql"), "83e7ae864d7b49842a1a299977e4e82e11e2ec66c26cf98716667fc7b02771beb1c5ec4da50f76f46e9854599ec1aee3"),
            (include_str!("../migrations/0015_catalogue_kits.sql"), "a3e499d4f7f4cbfb2bcc5a75731a73aa4fdcaa484be0b3c319ec1cf944665d80da4ad4fbe80450af42a42d09e3575b97"),
            (include_str!("../migrations/0016_custom_kit_volumes.sql"), "4e126c204229ce075d248f094e76e63f18315e8042bbd5cf6c927c836cb932a52ba4fddcab04b37ce5d8cdf64e472e51"),
            (include_str!("../migrations/0017_more_readings.sql"), "30d0a535721b35ddf9a404bcf8c3bee849db8bb6b9d2bdb8ddff46b4e445cee43beeb4fdbbf9b723e00c97cd8660bb2a"),
            (include_str!("../migrations/0018_fertiliser.sql"), "5c42beafae0cb94a11619a000f5ad99decc6e62a19b7792618240f1c3de79e57f933d02a92678726abfd15086b75f055"),
            (include_str!("../migrations/0019_care_repeat.sql"), "9e5015635b9343fdf5e702414a97b0cded32d1f39d9482fc1db76aa150f6c1cdd5c3a6e359b96925998e10c61b46867f"),
            (include_str!("../migrations/0020_sexes_qty.sql"), "9245b50171c90c2deb2c1fa1ff1b8fbd95d75c1dc25be88f25904ae9dee411d8c9d02513f2d4aa4f30047a3d1ad1414d"),
            (include_str!("../migrations/0021_my_species.sql"), "51a160278177587d10bf711125e96d65b54f2a27094bf30ad965abce7dfe64ea910b68cee257b0d06dfbaec5e4913ab6"),
            (include_str!("../migrations/0022_equipment_specs.sql"), "e9b52fafcfed8c74742062dca6b13c19f4928645fc5e33fd2cf1f36b4493987f2b3521ae2de606602ff9e3ae63a6b191"),
            (include_str!("../migrations/0023_specimen_extras.sql"), "dfa0c16cf32311a28568e1f7bc9ba73f5b8d3a13156c17fa343869d0fa57b7a2027f9d77f6473da666b60c00292e59f8"),
            (include_str!("../migrations/0024_reading_notes.sql"), "f56e90005c0e2e240580870eb184dcd59a33de52b403114d14ab81cbf1cab21fe5e2c3b09c26929411c630d689e3acc2"),
            (include_str!("../migrations/0025_tank_id_indexes.sql"), "ecfd8d56b0e389da6aee60f0b4fb85dc7d3f763eaa950ce8cd5995d6ebcaee5c7d435a222994491c17855b1ccaa701f5"),
            (include_str!("../migrations/0026_reading_index_all_params.sql"), "897ee4e1a22578200c77cfc515162eb9e9aae7d25915185f258c64ff487a419d2a5826bf936c7b679f6681e32bf8a71c"),
            (include_str!("../migrations/0027_my_species_kh.sql"), "d73ca1885372a287b3344f411bbdd83df9aafaf0c6cac6a7410464fb4336e39b9b99f7f8d6e02d2fc0c556228b64dfba"),
        ];
        for (i, (sql, want)) in pinned.iter().enumerate() {
            let got: String = Sha384::digest(sql.as_bytes()).iter().map(|b| format!("{b:02x}")).collect();
            assert_eq!(&got, want, "migration {} was edited after being applied", i + 1);
        }
    }
}
