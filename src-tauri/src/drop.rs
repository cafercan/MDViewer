//! Pencereye sürüklenip bırakılan yol: Markdown dosyası açılır, klasör
//! çalışma alanı olur, görsel açık belgeye gömülür, gerisi yok sayılır.
use mdflow_core::links::MD_EXTENSIONS;
use std::path::Path;

/// Belgeye gömülebilen görsel uzantıları.
const IMAGE_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "avif"];

/// Gömülecek en büyük görsel (bayt); arayüzdeki sınırla aynı (`public/embed-image.js`).
pub const MAX_IMAGE_BYTES: u64 = 10 * 1024 * 1024;

/// `"file"` (.md/.markdown dosya), `"folder"` (klasör), `"image"` (görsel) ya da `"other"`.
pub fn classify_drop(path: &Path) -> &'static str {
    if path.is_dir() {
        return "folder";
    }
    let name = path.file_name().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
    if !path.is_file() {
        "other"
    } else if MD_EXTENSIONS.iter().any(|e| name.ends_with(e)) {
        "file"
    } else if IMAGE_EXTENSIONS.iter().any(|e| name.rsplit_once('.').is_some_and(|(_, x)| x == *e)) {
        "image"
    } else {
        "other"
    }
}

/// Bırakılan görsel için olay yükü: `{path, kind: "image", mime, bytes, data}`.
/// `data` base64'tür; dosya sınırı aşıyor ya da okunamıyorsa `null` (arayüz uyarır).
pub fn image_payload(path: &Path) -> serde_json::Value {
    use base64::Engine;
    let bytes = std::fs::metadata(path).map(|m| m.len()).unwrap_or(0);
    let data = if bytes <= MAX_IMAGE_BYTES {
        std::fs::read(path).ok().map(|b| base64::engine::general_purpose::STANDARD.encode(b))
    } else {
        None
    };
    serde_json::json!({
        "path": path.to_string_lossy(),
        "kind": "image",
        "mime": crate::asset::mime_for(path),
        "bytes": bytes,
        "data": data,
    })
}

/// Bırakılan ilk yolu `dropped-path` olayıyla arayüze iletir.
pub fn on_window_event<R: tauri::Runtime>(window: &tauri::Window<R>, event: &tauri::WindowEvent) {
    use tauri::{DragDropEvent, Emitter, WindowEvent};
    if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event {
        if let Some(p) = paths.first() {
            let kind = classify_drop(p);
            if kind == "image" {
                // Okuma ve kodlama arayüz iş parçacığını bekletmesin
                let (window, p) = (window.clone(), p.clone());
                std::thread::spawn(move || {
                    let _ = window.emit("dropped-path", image_payload(&p));
                });
                return;
            }
            let payload = serde_json::json!({"path": p.to_string_lossy(), "kind": kind});
            let _ = window.emit("dropped-path", payload);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn classify_drop_md_file() {
        let t = TempDir::new().unwrap();
        let f = t.path().join("a.MD");
        std::fs::write(&f, "# a").unwrap();
        assert_eq!(classify_drop(&f), "file");
        let g = t.path().join("b.markdown");
        std::fs::write(&g, "# b").unwrap();
        assert_eq!(classify_drop(&g), "file");
    }

    #[test]
    fn classify_drop_dir() {
        let t = TempDir::new().unwrap();
        assert_eq!(classify_drop(t.path()), "folder");
    }

    #[test]
    fn classify_drop_other() {
        let t = TempDir::new().unwrap();
        let f = t.path().join("a.txt");
        std::fs::write(&f, [1]).unwrap();
        assert_eq!(classify_drop(&f), "other");
        assert_eq!(classify_drop(&t.path().join("yok.md")), "other");
        assert_eq!(classify_drop(&t.path().join("yok.png")), "other");
        let g = t.path().join("png");
        std::fs::write(&g, [1]).unwrap();
        assert_eq!(classify_drop(&g), "other");
    }

    #[test]
    fn classify_drop_image() {
        let t = TempDir::new().unwrap();
        for name in ["a.png", "b.JPG", "ekran görüntüsü.webp"] {
            let f = t.path().join(name);
            std::fs::write(&f, [1]).unwrap();
            assert_eq!(classify_drop(&f), "image", "{name}");
        }
    }

    #[test]
    fn image_payload_base64_and_mime() {
        let t = TempDir::new().unwrap();
        let f = t.path().join("ş.png");
        std::fs::write(&f, [0x89, b'P', b'N', b'G']).unwrap();
        let p = image_payload(&f);
        assert_eq!(p["kind"], "image");
        assert_eq!(p["mime"], "image/png");
        assert_eq!(p["bytes"], 4);
        assert_eq!(p["data"], "iVBORw==");
    }

    #[test]
    fn image_payload_too_large_has_no_data() {
        let t = TempDir::new().unwrap();
        let f = t.path().join("büyük.png");
        let file = std::fs::File::create(&f).unwrap();
        file.set_len(MAX_IMAGE_BYTES + 1).unwrap();
        let p = image_payload(&f);
        assert_eq!(p["bytes"], MAX_IMAGE_BYTES + 1);
        assert!(p["data"].is_null());
    }
}
