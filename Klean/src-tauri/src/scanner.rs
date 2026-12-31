use jwalk::WalkDir;
use serde::Serialize;
use std::collections::HashMap;
use std::path::Path;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Serialize, Clone)]
pub struct FileEntry {
    pub path: String,
    pub size: u64,
}

#[derive(Debug, Serialize, Clone)]
pub struct ScanResult {
    pub top_files: Vec<FileEntry>,
    pub top_folders: Vec<FileEntry>,
}

#[tauri::command]
pub async fn scan_directory(app: AppHandle, path: String) -> Result<ScanResult, String> {
    let results = tauri::async_runtime::spawn_blocking(move || {
        let mut files: Vec<FileEntry> = Vec::new();
        let mut folder_sizes: HashMap<String, u64> = HashMap::new();
        let mut scanned_count: usize = 0;

        for entry in WalkDir::new(&path).follow_links(false) {
            if let Ok(entry) = entry {
                if entry.file_type().is_file() {
                    if let Ok(metadata) = entry.metadata() {
                        let size = metadata.len();
                        let entry_path = entry.path();

                        files.push(FileEntry {
                            path: entry_path.to_string_lossy().to_string(),
                            size,
                        });

                        // Soma o tamanho à pasta-mãe e a todas as pastas acima dela
                        let mut current = entry_path.parent();
                        while let Some(parent) = current {
                            let parent_str = parent.to_string_lossy().to_string();
                            *folder_sizes.entry(parent_str).or_insert(0) += size;
                            if parent == Path::new(&path) {
                                break;
                            }
                            current = parent.parent();
                        }
                    }
                }

                scanned_count += 1;
                if scanned_count % 5000 == 0 {
                    let _ = app.emit("scan-progress", scanned_count);
                }
            }
        }

        // Top 100 ficheiros
        files.sort_unstable_by(|a, b| b.size.cmp(&a.size));
        files.truncate(100);

        // Top 50 pastas
        let mut folders: Vec<FileEntry> = folder_sizes
            .into_iter()
            .map(|(path, size)| FileEntry { path, size })
            .collect();
        folders.sort_unstable_by(|a, b| b.size.cmp(&a.size));
        folders.truncate(50);

        ScanResult {
            top_files: files,
            top_folders: folders,
        }
    })
    .await
    .map_err(|e| e.to_string())?;

    Ok(results)
}

#[tauri::command]
pub fn move_to_trash(path: String) -> Result<(), String> {
    trash::delete(&path).map_err(|e| format!("Erro ao mover para a reciclagem: {}", e))
}