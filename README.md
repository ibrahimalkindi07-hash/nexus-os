# NEXUS OS

A modular Windows desktop environment built on Electron.

> **Important:** Nexus OS is an *application* that runs **on top of** Windows.
> It is **not** a replacement OS. Windows remains the host operating system;
> Nexus OS gives you a focused, cyber-styled workspace with its own apps,
> window manager, and lock screen.

---

## Features (v1.0.0)

- **Boot sequence** — terminal-style animated startup, then lock screen.
- **Lock screen** — local PIN (does *not* replace Windows login).
- **Window manager** — drag, resize, minimize, maximize, close, z-index
  focus, taskbar reflection, double-click titlebar to maximize.
- **Start menu** — searchable app launcher.
- **Taskbar** — clock, network status, app dock, start button.
- **Notifications** — in-app toasts + Windows native notifications.
- **Apps**
  - **Files** — local file browser (refuses to write/delete Windows system roots).
  - **Terminal** — allow-listed commands only (no raw shell exposed).
  - **Code Editor** — tabs, line numbers, syntax highlighting for
    JavaScript, TypeScript, Python, HTML, CSS, JSON, C++, C#, Java;
    find/replace, undo/redo, copy-to-Claude workflow.
  - **Browser** — opens URLs in your system default browser (does not
    bypass CSP / X-Frame-Options, by design).
  - **Notes** — local notes with auto-save, search, rename, delete.
  - **Settings** — themes, accent color, font size, wallpaper, PIN.
  - **System Info** — CPU, RAM, network, software versions, user data path.
  - **Gang Chat / Security Lab / Whiteboard** — integration slots for the
    existing standalone projects.

---

## Security model

Nexus OS is built with the secure Electron defaults:

- `contextIsolation: true`
- `nodeIntegration: false`
- `webSecurity: true`
- All filesystem access, terminal commands, and external URLs go through
  validated IPC handlers in `main.js`.
- The renderer never sees `require`, `process`, `fs`, `child_process`,
  or any Node API. Every privileged operation is exposed as a method on
  the `window.nexus` object defined by `preload.js`.
- Path validation rejects writes/deletes inside protected Windows
  directories (`Windows`, `Program Files`, `Program Files (x86)`,
  `ProgramData`, `System32`, `SysWOW64`).
- The terminal does **not** execute arbitrary commands. Only commands in
  the `ALLOWED_COMMANDS` allow-list will run.
- Web content cannot navigate the BrowserWindow — any attempt to open
  external URLs is delegated to the user's default browser.

---

## Requirements

- **Windows 10 or later** (64-bit)
- **Node.js 18 or later** — https://nodejs.org/
- **npm** (bundled with Node.js)

---

## Install and run

Open Command Prompt **in the NexusOS folder** and run:

```bat
npm install
npm start
```

That's it. The boot screen will play, then the lock screen will appear.
Type any PIN (if you set one in **Settings → Security**) or just press
**UNLOCK** to enter the desktop.

### What the project does for you automatically

- **No global Electron install required.** The project uses a custom
  launcher (`launch.js`) that finds the Electron binary inside
  `node_modules/electron/` directly. You never have to put `electron`
  on your PATH.
- **Auto-recovers from a failed Electron download.** If `npm install`
  completed but the Electron runtime binary didn't actually download
  (a common issue on slow/blocked networks), `launch.js` will detect the
  missing binary and re-run `electron`'s downloader with a clear
  progress message.
- **Uses a fast mirror** (`https://npmmirror.com/mirrors/electron/`)
  by default, configured in `.npmrc`. This avoids the slow
  github-releases download that frequently fails on residential /
  corporate networks.

---

## Troubleshooting

### "Electron is not recognized as an internal or external command"

This means the Electron runtime binary wasn't installed. Two common causes:

1. **The Electron npm package is in `devDependencies` and got skipped.**
   This project now declares Electron as a regular `dependency`, so this
   should not happen anymore. If it does, run:
   ```bat
   npm install --include=dev
   ```

2. **The Electron binary download itself failed** (network blocked,
   antivirus quarantined the zip, etc.). Run the repair command:
   ```bat
   npm run repair
   ```
   If that also fails, set an explicit mirror and retry:
   ```bat
   set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
   npm run repair
   ```

3. **Stale partial install.** Delete `node_modules` and try again:
   ```bat
   rmdir /s /q node_modules
   npm install
   ```

### The window opens but is blank / black

The Electron runtime is downloading on first launch; wait a few seconds.
If it stays blank, press **Ctrl+Shift+I** to open DevTools and check the
console.

### `npm install` hangs or times out

You are probably behind a slow proxy. Edit `.npmrc` and change
`electron_mirror` to a faster mirror, or run:
```bat
npm config set fetch-retries 5
npm config set fetch-retry-mintimeout 20000
npm install
```

### Other commands

```bat
npm run dev      # launch with --enable-logging (extra diagnostics)
npm run build    # produce dist/NexusOS Setup *.exe + portable .exe
npm run repair   # re-download the Electron runtime binary
```

---

## Build a Windows executable

```powershell
# Produces an installer + a portable .exe in ./dist
npm run build
```

After the build completes you'll find:

- `dist/NexusOS Setup x.y.z.exe` — NSIS installer
- `dist/NexusOS x.y.z.exe` — portable executable (double-click to run)

> **Note on icons:** the build expects `assets/icons/nexus.ico`. If the
> icon is missing the build will still succeed, but you should drop a
> real `.ico` file there for a polished installer.

---

## Project layout

```
NexusOS/
├── package.json           # Electron + electron-builder config
├── main.js                # Main process: IPC handlers, security
├── preload.js             # Secure contextBridge → window.nexus
├── index.html             # UI shell (boot, lock, desktop, templates)
├── renderer.js            # Renderer entry: lock flow, app routing
│
├── core/                  # Core UI controllers
│   ├── wm.js              # Window manager
│   ├── boot.js            # Boot animation
│   ├── notify.js          # Toast notifications
│   ├── startmenu.js       # Start menu + search
│   └── desktop.js         # Desktop icons, clock, network tray
│
├── apps/                  # One folder per app (modular)
│   ├── files/             # Local file browser
│   ├── terminal/          # Controlled terminal
│   ├── editor/            # Code editor
│   ├── browser/           # URL launcher
│   ├── notes/             # Local notes
│   ├── settings/          # Settings panel
│   ├── system/            # System Info
│   ├── security/          # Security Lab (placeholder)
│   ├── gangchat/          # Gang Chat (placeholder)
│   └── whiteboard/        # Whiteboard (placeholder)
│
├── styles/
│   ├── desktop.css        # Boot / lock / desktop / taskbar / start
│   ├── windows.css        # Window chrome
│   ├── terminal.css       # Terminal app
│   └── apps.css           # Per-app styles
│
├── assets/
│   ├── icons/             # App icons (drop nexus.ico here for build)
│   └── wallpapers/        # Optional wallpaper images
│
└── README.md
```

---

## Adding a new app

1. Create `apps/<your-app>/<your-app>.js`.
2. Define an app object and call `window.registerApp({ id, title, icon, factory })`.
3. Add an entry to the `START_MENU_APPS` list in `core/startmenu.js`
   (and optionally to `DESKTOP_ICONS` in `core/desktop.js`).
4. Add a `<script>` tag for your app in `index.html`.

Example minimal app:

```js
window.registerApp({
  id: 'myapp',
  title: 'My App',
  icon: '🧩',
  factory(container) {
    container.innerHTML = '<div style="padding:16px">Hello from My App!</div>';
    return { dispose() {} };
  }
});
```

---

## Integrating existing projects

For Gang Chat, Security Lab, and Whiteboard, edit
`apps/<name>/<name>.js` and replace the placeholder `factory(container)`
with the body of your existing project (mounting into `container`).
The `main.js` `external:open` handler can also be extended to spawn your
project's process directly.

---

## Known limitations (v1.0.0)

- **Browser is a launcher, not an iframe.** Most modern sites block
  embedding (CSP / X-Frame-Options). Trying to bypass that would be a
  security regression, so the Browser app instead hands the URL off to
  your default browser.
- **Terminal is a fixed allow-list.** If you need an additional safe
  command, add it to the `ALLOWED_COMMANDS` table in `main.js`.
- **File Manager writes are blocked** inside Windows system roots.
  This is intentional.
- **No code signing.** Windows SmartScreen may warn on first launch of
  the built `.exe`. Click *More info → Run anyway*.
- **No embedded Monaco / VS Code.** The Code Editor uses a custom
  textarea + highlight overlay to keep the install footprint small.
  Switching to Monaco later is a drop-in change inside
  `apps/editor/editor.js`.

---

## License

MIT — do whatever you want, no warranty.
