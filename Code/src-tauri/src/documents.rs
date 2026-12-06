use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::ipc::InvokeBody;
use tauri::{AppHandle, Manager};

use crate::image_store::{sniff_ext, store_with};

pub fn sniff_doc_ext(bytes: &[u8]) -> Result<&'static str, String> {
    if bytes.starts_with(b"%PDF-") {
        return Ok("pdf");
    }
    sniff_ext(bytes).map_err(|_| "not a PDF, JPEG, PNG or WebP file".to_string())
}

pub fn document_rel_path(bytes: &[u8], ext: &str) -> Result<String, String> {
    let ext = ext.to_ascii_lowercase();
    if !matches!(ext.as_str(), "pdf" | "jpg" | "jpeg" | "png" | "webp") {
        return Err(format!("unsupported document file type: {ext}"));
    }
    let h: String = Sha256::digest(bytes).iter().map(|&b| format!("{b:02x}")).collect();
    Ok(format!("documents/{}/{}/{h}.{ext}", &h[0..2], &h[2..4]))
}

#[tauri::command]
pub async fn store_document(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let bytes: &[u8] = match request.body() {
        InvokeBody::Raw(data) => data,
        _ => return Err("only a raw file body (InvokeBody::Raw) is accepted".to_string()),
    };
    if bytes.len() > 20 * 1024 * 1024 {
        return Err("file exceeds the 20 MB limit".to_string());
    }
    let ext = sniff_doc_ext(bytes)?;
    let rel = document_rel_path(bytes, ext)?;
    let base = app.path().app_data_dir().map_err(|e| format!("app_data_dir() failed: {e}"))?;
    store_with(&base, &rel, bytes, || async { Ok(()) }).await?;
    Ok(rel)
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct InvoiceDraft {
    pub supplier: Option<String>,
    pub number: Option<String>,
    pub issue_date: Option<String>,
    pub total: Option<f64>,
    pub warranty_until: Option<String>,
}

fn looks_like_date(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() == 10
        && b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() })
}

pub fn parse_invoice_draft(body: &str) -> Result<InvoiceDraft, String> {
    let v = crate::extract_json(body)?;
    if !v.is_object() {
        return Err("Model did not return a JSON object".to_string());
    }
    let text = |k: &str| {
        v.get(k)
            .and_then(|x| x.as_str())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    };
    let date = |k: &str| text(k).filter(|s| looks_like_date(s));
    let total = v.get("total").and_then(|x| x.as_f64()).filter(|t| t.is_finite() && *t >= 0.0);
    Ok(InvoiceDraft {
        supplier: text("supplier"),
        number: text("number"),
        issue_date: date("issue_date"),
        total,
        warranty_until: date("warranty_until"),
    })
}

const INVOICE_PROMPT: &str = "This is a photo of an invoice or receipt. Reply with ONLY a JSON object: \
{\"supplier\": supplier name, \"number\": invoice number, \"issue_date\": invoice date as YYYY-MM-DD, \
\"total\": grand total as a number, \"warranty_until\": warranty end date as YYYY-MM-DD if printed}. \
Use null for anything you cannot read.";

#[tauri::command]
pub async fn read_invoice(image_b64: String, model: Option<String>) -> Result<InvoiceDraft, String> {
    let body = crate::generate(crate::DEFAULT_OLLAMA, &crate::resolve_model(model), &image_b64, INVOICE_PROMPT).await?;
    parse_invoice_draft(&body)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn envelope(text: &str) -> String {
        serde_json::json!({ "response": text }).to_string()
    }

    #[test]
    fn sniffs_pdf_and_pictures_and_refuses_the_rest() {
        assert_eq!(sniff_doc_ext(b"%PDF-1.7 ...").unwrap(), "pdf");
        assert_eq!(sniff_doc_ext(&[0xFF, 0xD8, 0xFF, 0xE0]).unwrap(), "jpg");
        assert_eq!(sniff_doc_ext(&[0x89, b'P', b'N', b'G', 1, 2]).unwrap(), "png");
        assert!(sniff_doc_ext(b"hello world").is_err());
        assert!(sniff_doc_ext(b"").is_err());
    }

    #[test]
    fn document_path_is_content_addressed_under_documents() {
        let p = document_rel_path(b"%PDF-1.4", "pdf").unwrap();
        assert!(p.starts_with("documents/") && p.ends_with(".pdf"));
        let parts: Vec<&str> = p.split('/').collect();
        assert_eq!(parts.len(), 4);
        assert_eq!(parts[3].len(), 64 + 4);
        assert!(parts[3].starts_with(&format!("{}{}", parts[1], parts[2])));
        assert_eq!(p, document_rel_path(b"%PDF-1.4", "pdf").unwrap());
        assert_ne!(p, document_rel_path(b"%PDF-1.5", "pdf").unwrap());
        assert!(document_rel_path(b"x", "exe").is_err());
    }

    #[test]
    fn parses_an_invoice_draft() {
        let d = parse_invoice_draft(&envelope(
            "```json\n{\"supplier\":\"Aqua Shop\",\"number\":\"INV-7\",\"issue_date\":\"2026-03-01\",\"total\":19.99,\"warranty_until\":\"2028-03-01\"}\n```",
        ))
        .unwrap();
        assert_eq!(d.supplier.as_deref(), Some("Aqua Shop"));
        assert_eq!(d.number.as_deref(), Some("INV-7"));
        assert_eq!(d.issue_date.as_deref(), Some("2026-03-01"));
        assert_eq!(d.total, Some(19.99));
        assert_eq!(d.warranty_until.as_deref(), Some("2028-03-01"));
    }

    #[test]
    fn invoice_draft_nulls_and_garbage() {
        let d = parse_invoice_draft(&envelope(
            "{\"supplier\":null,\"issue_date\":\"1 March\",\"total\":-5,\"warranty_until\":null}",
        ))
        .unwrap();
        assert_eq!(d, InvoiceDraft { supplier: None, number: None, issue_date: None, total: None, warranty_until: None });
        assert!(parse_invoice_draft(&envelope("Sorry, I cannot read that.")).is_err());
    }
}
