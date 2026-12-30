<p align="center">
  <img src="public/favicon.svg" alt="" width="88">
</p>

<h1 align="center">MD Flow Viewer</h1>

<p align="center">
  A fast, local Markdown viewer and editor.<br>
  Windows, macOS, Linux and Android.
</p>

<p align="center">
  <b>English</b> · <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <a href="https://github.com/cafercan/MDViewer/releases/latest"><img src="https://img.shields.io/github/v/release/cafercan/MDViewer?label=release&color=4f46e5" alt="Latest release"></a>
  <a href="https://github.com/cafercan/MDViewer/actions/workflows/test.yml"><img src="https://github.com/cafercan/MDViewer/actions/workflows/test.yml/badge.svg?branch=main" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-0891b2" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://github.com/cafercan/MDViewer/releases/latest"><b>Download</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#a-quick-tour">Tour</a> ·
  <a href="#syncing-with-your-phone">Sync</a> ·
  <a href="#development">Development</a>
</p>

<p align="center">
  <img src="docs/img/en-reading.webp" alt="Reading view: file explorer on the left; tasks, a callout and a Mermaid diagram in the note" width="900">
</p>

## Why MD Flow Viewer

- **Your files stay yours.** Notes are plain `.md` files on your disk, readable in any other editor. No account and no server.
- **Write where you read.** The live editor renders the note as you type instead of splitting the window into source and preview.
- **Phone sync without a cloud.** Your computer and Android phone sync directly over your own network, end-to-end encrypted.
- **Careful with untrusted files.** Documents are sanitized before they are shown, and file access is limited to the folders you open.

## Features

| Area | What you get |
|---|---|
| **Reading** | Live reload, table of contents, Mermaid, code highlighting, callouts (`> [!NOTE]`), `==highlights==`, focus mode |
| **Writing** | Live editor that looks like the reading view, autosave, formatting shortcuts, task boxes you can tick while reading, screenshots pasted with `Ctrl+V` or images dropped on the window (embedded in the document, no separate file) |
| **Notes** | Folder explorer, pinned notes, daily note, `[[wikilinks]]` and backlinks |
| **Finding** | Command palette, search across all notes, find in page, recent files |
| **Appearance** | 60 themes, your own themes, accent color, font and spacing settings, custom CSS |
| **Languages** | English, Türkçe, Azərbaycanca, Deutsch, Français, Español, Português, Русский, 日本語, 简体中文 |
| **More** | PDF export, phone sync, in-app updates |

On first launch the app uses your system language if it is supported, otherwise English. To change it, open Settings (`Ctrl+,`) › **Appearance** › **Language**. Versions up to 3.8.0 always start in Turkish; there the path is **Görünüm** › **Dil**. Some error messages are still Turkish only.

## Installation

Packages are on the [latest release page](https://github.com/cafercan/MDViewer/releases/latest).

| System | File | How to install |
|---|---|---|
| **Windows** x64 | `.exe` | Run it. Needs [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/), which Windows 11 already includes |
| **macOS** 11+, Apple Silicon | `.dmg` | Drag the app to Applications, then see [first launch](#first-launch-on-macos) |
| **Debian / Ubuntu** 22.04+ | `.deb` | `sudo apt install ./mdflowviewer_*_amd64.deb` |
| **Fedora / RHEL** | `.rpm` | `sudo dnf install ./mdflowviewer-*.x86_64.rpm` |
| **openSUSE** | `.rpm` | `sudo zypper install ./mdflowviewer-*.x86_64.rpm` |
| **Arch / Manjaro** | `.pkg.tar.zst` | `sudo pacman -U mdflowviewer-bin-*.pkg.tar.zst` |
| **Android** | `.apk` | Open the file on the phone and install it. The latest APK is in [3.7.1](https://github.com/cafercan/MDViewer/releases/tag/v3.7.1); 3.8.0 has none |

For Arch, `mdflowviewer` and `mdflowviewer-bin` are also on the AUR; the AUR version may lag behind.

To open a `.md` file directly, right-click it and choose **Open With → MD Flow Viewer**.

### First launch on macOS

The app is not signed with an Apple Developer ID, so macOS blocks the first launch. Choose **System Settings → Privacy & Security → Open Anyway**, or run this once:

```bash
xattr -dr com.apple.quarantine "/Applications/MD Flow Viewer.app"
```

Installing through [C Launcher](https://github.com/cafercan/c-launcher) avoids this warning.

## A quick tour

### Writing

There is no separate preview pane: text looks the same while you write as it does when you read. Markdown marks appear only where the cursor is, and what you type is saved as is.

<p align="center">
  <img src="docs/img/en-editor.webp" alt="Editing view: the == marks are visible around the highlight at the cursor, the rest of the note is rendered" width="760">
</p>

### Command palette

`Ctrl+K` searches note names, note contents and commands in one box.

<p align="center">
  <img src="docs/img/en-palette.webp" alt="Command palette: notes, commands and matches inside notes" width="760">
</p>

### Themes and settings

Pick one from the gallery, mark your favorites or make your own.

<table>
  <tr>
    <td width="50%"><img src="docs/img/en-themes.webp" alt="Theme gallery in Settings"></td>
    <td width="50%"><img src="docs/img/en-dark.webp" alt="The same note in a dark green theme"></td>
  </tr>
</table>

### Android

The same notes with an interface arranged for the phone: formatting bar, notes from shared text and home screen shortcuts.

<p align="center">
  <img src="docs/img/en-phone.webp" alt="Android: note list, theme gallery and sync screens" width="820">
</p>

## Syncing with your phone

1. On the computer, open **Settings › Sync**, choose the folder and press **Show code**.
2. On the phone, in **Settings › Sync**, press **Search** or type the address, enter the code and press **Pair**. If it fails, the screen tells you which step got stuck and what to do.

Both devices must be on the same local network or the same Tailscale network, with the app open on both. The phone syncs every 45 seconds and whenever you save a note. If a note changed on both sides, both versions are kept. If the devices cannot connect, allow port 47823 (TCP and UDP) in your firewall.

## Shortcuts

| Shortcut | Action | Shortcut | Action |
|---|---|---|---|
| `Ctrl+K` | Command palette | `Ctrl+O` | Open file |
| `Ctrl+N` | New note | `Ctrl+Shift+O` | Open folder |
| `Ctrl+F` | Find in page | `Ctrl+P` | Export to PDF |
| `Ctrl+,` | Settings | `F9` | Focus mode |
| `Alt+←` / `Alt+→` | Back / forward | `Ctrl+B` / `Ctrl+I` | Bold / italic (while editing) |

## Security

- Sync is off by default, and no network port is open while it is off. When it is on, only private network addresses are accepted and the connection is end-to-end encrypted.
- Documents are sanitized with DOMPurify; file access is limited to the document's folder and the explorer root.
- Updates are verified with SHA-256 before they are installed.

Details: [security model](docs/GELISTIRME.md#güvenlik-modeli) (in Turkish).

## Development

The interface is plain HTML/CSS/JS; the shell is Rust and [Tauri 2](https://tauri.app).

```bash
npm install
npx tauri dev --no-dev-server
```

Architecture, tests and packaging: [docs/GELISTIRME.md](docs/GELISTIRME.md) (in Turkish).

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/cafercan/MDViewer/issues). For a pull request, please run the tests first:

```bash
cargo test --workspace
node --test tests/*.test.js
```

Translations live in `public/locales/`, one file per language; fixes from native speakers are especially useful.

## License

[MIT](LICENSE)
