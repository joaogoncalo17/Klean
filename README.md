# Klean

**Klean** is a desktop application that helps you find the heaviest files and folders on your PC and delete them to free up disk space. Built with [Tauri 2](https://tauri.app/), [React 19](https://react.dev/), [Vite](https://vitejs.dev/), and Rust, it features a modern "liquid glass" UI with translucent panels, animated gradient backgrounds, and glassmorphism effects.

> Klean scans a directory you choose, lists the largest files and folders, and lets you move individual files to the system trash/recycle bin with a confirmation step to prevent accidental deletion.

---

## Table of Contents

- [Features](#features)
- • [Tech Stack](#tech-stack)
- • [Architecture](#architecture)
- • [Requirements](#requirements)
- • [Getting Started](#getting-started)
- • [Available Scripts](#available-scripts)
- • [How to Use](#how-to-use)
- • [Tauri Commands (Rust Backend)](#tauri-commands-rust-backend)
- • [Design System: Liquid Glass](#design-system-liquid-glass)
- • [Project Structure](#project-structure)
- • [Roadmap](#roadmap)
- • [Contributing](#contributing)
- • [License](#license)

---

## Features

- **Scan any directory** — pick a folder (e.g. `C:\Users\YourName\Downloads`) and scan it for large files and folders.
- **Top files list** — see the 100 heaviest files found, sorted by size.
- **Top folders list** — see the 50 heaviest folders, with sizes aggregated recursively from their contents.
- **Real-time progress** — live counter of files scanned during the operation.
- **Safe deletion** — move files to the system trash/recycle bin (not permanent deletion) with an "Are you sure?" confirmation dialog.
- **Size formatting** — sizes shown in KB, MB, or GB automatically.
- **Responsive layout** — works on windowed desktop sizes and adapts to narrower screens.
- **Liquid glass UI** — translucent glass panels, backdrop blur, animated mesh gradient background, light/dark theme support via `prefers-color-scheme`.
- **Lightweight** — no CSS frameworks; pure CSS with React and Tauri.

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | React | 19.1.0 |
| Frontend renderer | React DOM | 19.1.0 |
| Build tool | Vite | 8.0.16 |
| Desktop framework | Tauri | 2 |
| Tauri frontend API | `@tauri-apps/api` | 2 |
| Tauri opener plugin | `@tauri-apps/plugin-opener` | 2 |
| Backend language | Rust | edition 2024 |
| Directory walking | `jwalk` | 0.8 |
| Safe trash deletion | `trash` | 5.2 |
| Serialization | `serde` / `serde_json` | 1 |

---

## Architecture

Klean is a standard Tauri 2 application:

- **Frontend** (`src/`): React + Vite SPA. Handles the UI, user input, scan triggering, result rendering, and deletion confirmation.
- **Backend** (`src-tauri/src/`): Rust. Exposes two Tauri commands to the frontend:
  - `scan_directory` — walks the chosen directory, collects file sizes, aggregates folder sizes, and returns the top files and folders.
  - `move_to_trash` — moves a file to the system trash/recycle bin.
- **Communication**: Tauri IPC via `invoke` from the frontend; progress is streamed back through a Tauri event (`scan-progress`).
- **Window config** (`tauri.conf.json`): 800×600 main window, identifier `com.al78887.klean`.

### Data flow

1. User enters a directory path and clicks **Scan**.
2. Frontend calls `invoke("scan_directory", { path })`.
3. Rust walks the directory with `jwalk` (blocking task on a background thread).
4. Every 5,000 entries, Rust emits a `scan-progress` event; the frontend updates the status text.
5. When finished, Rust returns the top 100 files and top 50 folders, sorted by size descending.
6. Frontend renders the results in glass cards.
7. User clicks **Move to Trash** on a file → confirmation appears → user confirms → Rust calls `trash::delete()`.

---

## Requirements

- **Node.js** 18+ and npm (for the frontend)
- **Rust** toolchain (for the Tauri backend)
- **Tauri CLI** (`cargo install tauri-cli` or via npm `@tauri-apps/cli`)
- **Windows** (the app is developed and targeted on Windows; Tauri supports macOS/Linux too)

---

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd Klean/Klean
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Run in development

```bash
npm run tauri dev
```

This starts the Vite dev server on `http://localhost:1420` and launches the Tauri desktop window.

### 4. Build for production

```bash
npm run build
npm run tauri build
```

The production installer/bundle will be generated in `src-tauri/target/release/`.

---

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite dev server (frontend only, port 1420) |
| `npm run build` | Build the frontend for production (`dist/`) |
| `npm run preview` | Preview the production build locally |
| `npm run tauri` | Run Tauri CLI commands (e.g. `tauri dev`, `tauri build`) |
| `npm run tauri dev` | Start frontend dev server + Tauri desktop app |
| `npm run tauri build` | Build the desktop application for distribution |

---

## How to Use

1. **Launch the app** — the main window opens with the Klean header and a scan bar.
2. **Enter a directory path** — type or paste a folder path (e.g. `C:\Users\YourName\Downloads`). The default is `C:\Users`.
3. **Click Scan** — the app starts walking the directory. A live counter shows how many files have been checked.
4. **Review results** — when the scan finishes, you see two tabs:
   - **Top Files** — the 100 largest individual files.
   - **Top Folders** — the 50 largest folders (recursive size).
5. **Delete a file** — click **Move to Trash** on a file row. A confirmation ("Are you sure?") appears. Click **Delete** to move it to the system trash, or **Cancel** to abort.
6. **Switch tabs** — click **Top Files** or **Top Folders** to toggle between the two lists.

---

## Tauri Commands (Rust Backend)

### `scan_directory(path: String) → ScanResult`

Scans the directory at `path` asynchronously on a background thread.

Returns:
- `top_files`: `Vec<FileEntry>` — top 100 files by size (descending).
- `top_folders`: `Vec<FileEntry>` — top 50 folders by aggregated size (descending).

Each `FileEntry` has:
- `path: String` — full filesystem path.
- `size: u64` — size in bytes.

Progress is emitted via the `scan-progress` Tauri event (payload = number of files scanned so far).

### `move_to_trash(path: String) → Result<(), String>`

Moves the file at `path` to the system trash/recycle bin using the `trash` crate. Returns an error message if the operation fails.

---

## Design System: Liquid Glass

The UI uses a custom "liquid glass" design system written in pure CSS (no frameworks):

- **Glass panels** — translucent backgrounds (`rgba(255,255,255,0.04)`), `backdrop-filter: blur(30px)`, thin borders, and soft shadows.
- **Animated mesh background** — three radial gradients that slowly shift position, creating a fluid, living backdrop.
- **Buttons** — four variants: `glass` (subtle), `accent` (blue gradient with glow), `danger` (pink/red hover), and `ghost` (muted).
- **Cards** — file/folder rows with icons, truncated paths with ellipsis, size badges, and hover lift effects.
- **Themes** — automatic light/dark mode based on `prefers-color-scheme`, with distinct color tokens for each.
- **Responsive** — collapsable scan bar, stacked cards, and full-width buttons on screens below 640px.

---

## Project Structure

```
Klean/
├── README.md                      # This file
├── index.html                     # Vite entry HTML
├── package.json                   # Frontend dependencies & scripts
├── vite.config.js                 # Vite configuration (Tauri-aware, port 1420)
├── src/
│   ├── main.jsx                   # React entry point
│   ├── App.jsx                    # Main application component
│   ├── App.css                    # Liquid glass design system & layout
│   └── assets/
│       └── react.svg
└── src-tauri/
    ├── Cargo.toml                 # Rust dependencies & profile config
    ├── build.rs                   # Tauri build script
    ├── tauri.conf.json            # Tauri application configuration
    ├── capabilities/
    │   └── default.json           # Window permissions
    ├── gen/                       # Generated Tauri schemas
    ├── icons/                     # App icons (PNG, ICNS, ICO)
    └── src/
        ├── lib.rs                 # Tauri app setup & command registration
        ├── main.rs                # Rust entry point
        └── scanner.rs             # scan_directory & move_to_trash commands
```

---

## Roadmap

- [ ] Add folder deletion support (currently files only)
- [ ] Add file type filters (e.g. show only `.zip`, `.iso`, `.bak`)
- [ ] Add scan exclusion patterns (skip `node_modules`, `.git`, etc.)
- [ ] Add persistent scan history
- [ ] Add dark/light theme toggle (currently follows OS preference)
- [ ] Add keyboard shortcuts (Ctrl+O to open folder, Ctrl+R to rescan)
- [ ] Add file preview before deletion
- [ ] Packaging for macOS and Linux

---

## Contributing

Contributions are welcome. To contribute:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Make your changes.
4. Run the frontend build to verify (`npm run build`).
5. Commit your changes.
6. Open a pull request.

Please follow the existing code style and keep the UI consistent with the liquid glass design system.

---

## License

This project is private and maintained by the author.

---

Built with ❤️ using Tauri, React, and Rust.
