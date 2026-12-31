import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import "./App.css";

const TAB_FILES = "files";
const TAB_FOLDERS = "folders";

const KB = 1024;
const MB = KB * 1024;
const GB = MB * 1024;

function formatSize(bytes) {
  if (bytes == null) return "—";
  if (bytes >= GB) return `${(bytes / GB).toFixed(2)} GB`;
  if (bytes >= MB) return `${(bytes / MB).toFixed(2)} MB`;
  return `${(bytes / KB).toFixed(2)} KB`;
}

function Btn({ children, variant = "glass", disabled, onClick, size = "md" }) {
  return (
    <button
      className={`btn btn--${variant} btn--${size}`}
      disabled={disabled}
      onClick={onClick}
      aria-disabled={disabled || undefined}
    >
      {children}
    </button>
  );
}

function Input({ value, onChange, placeholder, disabled }) {
  return (
    <input
      className="input"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      spellCheck={false}
      autoComplete="off"
    />
  );
}

function Icon({ kind }) {
  if (kind === "folder") {
    return (
      <svg className="icon icon--folder" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg className="icon icon--file" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M13 2V7h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EmptyState() {
  return (
    <div className="empty">
      <div className="empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z" />
        </svg>
      </div>
      <h2 className="empty-title">Nothing here</h2>
      <p className="empty-desc">Select a folder and click Scan to see the heaviest files and folders.</p>
    </div>
  );
}

function FileRow({ item, isFile, onDelete, confirming, onConfirmStart, onConfirmCancel }) {
  const isConfirming = confirming === item.path;
  return (
    <li className={`card ${isConfirming ? "card--confirming" : ""}`}>
      <div className="card-body">
        <div className="card-icon">{<Icon kind={isFile ? "file" : "folder"} />}</div>
        <div className="card-info">
          <div className="card-path" title={item.path}>
            {item.path}
          </div>
          <div className="card-kind">{isFile ? "File" : "Folder"}</div>
        </div>
      </div>
      <div className="card-footer">
        <span className="card-size">{formatSize(item.size)}</span>
        {isFile ? (
          isConfirming ? (
            <div className="confirm">
              <span className="confirm-label">Are you sure?</span>
              <Btn variant="danger" size="sm" onClick={onDelete}>
                Delete
              </Btn>
              <Btn variant="ghost" size="sm" onClick={onConfirmCancel}>
                Cancel
              </Btn>
            </div>
          ) : (
            <Btn variant="glass" size="sm" onClick={onConfirmStart}>
              Move to Trash
            </Btn>
          )
        ) : null}
      </div>
    </li>
  );
}

function App() {
  const [targetPath, setTargetPath] = useState("C:\\Users");
  const [status, setStatus] = useState("Ready to scan");
  const [files, setFiles] = useState([]);
  const [folders, setFolders] = useState([]);
  const [activeTab, setActiveTab] = useState(TAB_FILES);
  const [isScanning, setIsScanning] = useState(false);
  const [confirming, setConfirming] = useState(null);

  useEffect(() => {
    let isCancelled = false;
    let unlistenFn = null;

    listen("scan-progress", (event) => {
      if (!isCancelled) {
        setStatus(`Scanning… ${Number(event.payload ?? 0).toLocaleString()} files checked`);
      }
    }).then((unlisten) => {
      if (isCancelled) {
        unlisten();
      } else {
        unlistenFn = unlisten;
      }
    });

    return () => {
      isCancelled = true;
      if (unlistenFn) unlistenFn();
    };
  }, []);

  const startScan = useCallback(
    async (e) => {
      e.preventDefault();
      setIsScanning(true);
      setStatus("Starting scan…");
      setFiles([]);
      setFolders([]);
      setConfirming(null);

      try {
        const result = await invoke("scan_directory", { path: targetPath });
        setFiles(result.top_files ?? []);
        setFolders(result.top_folders ?? []);
        setStatus(
          `Done! ${result.top_files?.length ?? 0} files and ${result.top_folders?.length ?? 0} folders scanned.`
        );
      } catch (err) {
        setStatus(`Error: ${err}`);
      } finally {
        setIsScanning(false);
      }
    },
    [targetPath]
  );

  const handleDelete = useCallback(
    async (filePath) => {
      setConfirming(null);
      try {
        await invoke("move_to_trash", { path: filePath });
        setFiles((prev) => prev.filter((f) => f.path !== filePath));
        setStatus(`Moved to Trash: ${filePath}`);
      } catch (err) {
        setStatus(`Error deleting: ${err}`);
      }
    },
    []
  );

  const listToRender = activeTab === TAB_FILES ? files : folders;
  const hasResults = files.length > 0 || folders.length > 0;

  return (
    <main className="app">
      <div className="mesh" aria-hidden="true" />
      <div className="shell">
        <header className="header">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v18h18" />
                <path d="M19 19H5V5" />
              </svg>
            </div>
            <div>
              <h1 className="brand-title">Klean</h1>
              <p className="brand-desc">Find and delete the heaviest files on your PC.</p>
            </div>
          </div>
        </header>

        <section className="glass-panel scan-card">
          <form className="scan-bar" onSubmit={startScan}>
            <Input
              value={targetPath}
              onChange={(e) => setTargetPath(e.target.value)}
              placeholder="Ex: C:\Users\YourName\Downloads"
              disabled={isScanning}
            />
            <Btn variant="accent" size="md" disabled={isScanning}>
              {isScanning ? "Scanning…" : "Scan"}
            </Btn>
          </form>
          <p className="status">{status}</p>
        </section>

        {hasResults && (
          <>
            <div className="tabs">
              <Btn
                variant={activeTab === TAB_FILES ? "accent" : "glass"}
                size="md"
                onClick={() => setActiveTab(TAB_FILES)}
              >
                Top Files ({files.length})
              </Btn>
              <Btn
                variant={activeTab === TAB_FOLDERS ? "accent" : "glass"}
                size="md"
                onClick={() => setActiveTab(TAB_FOLDERS)}
              >
                Top Folders ({folders.length})
              </Btn>
            </div>

            <section className="glass-panel results-card">
              {listToRender.length === 0 ? (
                <EmptyState />
              ) : (
                <ul className="list">
                  {listToRender.map((item) => (
                    <FileRow
                      key={item.path}
                      item={item}
                      isFile={activeTab === TAB_FILES}
                      onDelete={() => handleDelete(item.path)}
                      confirming={confirming}
                      onConfirmStart={() => setConfirming(item.path)}
                      onConfirmCancel={() => setConfirming(null)}
                    />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export default App;
