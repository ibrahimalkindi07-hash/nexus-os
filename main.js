/**
 * Nexus OS - Main Process
 *
 * This is the Electron main process. It is the only place that has full
 * Node.js / OS access. The renderer (UI) runs sandboxed and can only
 * talk to us through the controlled IPC bridge defined in preload.js.
 *
 * Security model:
 *   - contextIsolation: true
 *   - nodeIntegration: false
 *   - sandbox: true (where possible)
 *   - All dangerous operations live here, behind validated IPC handlers.
 */

'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { execFile } = require('child_process');

// Disable the default menu (we render our own desktop UI).
Menu.setApplicationMenu(null);

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

const USER_DATA_DIR = app.getPath('userData');
const NOTES_DIR = path.join(USER_DATA_DIR, 'notes');
const NEXUS_HOME_DIR = path.join(USER_DATA_DIR, 'home');
const DOWNLOADS_DIR = path.join(USER_DATA_DIR, 'downloads');

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (err) {
    console.error('Failed to create dir', dir, err);
  }
}

ensureDir(NOTES_DIR);
ensureDir(NEXUS_HOME_DIR);
ensureDir(DOWNLOADS_DIR);

// ---------------------------------------------------------------------------
// Main window
// ---------------------------------------------------------------------------

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#000000',
    frame: false,            // We render our own title bar / chrome.
    title: 'Nexus OS',
    show: false,             // We show after boot animation finishes.
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,        // preload needs fs; we still keep renderer isolated.
      webSecurity: true,
      spellcheck: false,
      webviewTag: true       // Browser app uses <webview> for embedded sites
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Block the renderer from navigating to external URLs.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  // Open any new window requests in the user's real browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Intercept downloads from any <webview> in the renderer.
  // We force them to land in our userData/downloads/ folder so downloads
  // "stay inside Nexus OS" as the user requested.
  const session = mainWindow.webContents.session;
  session.on('will-download', (event, item, webContents) => {
    // event is the Event object; item is an Electron DownloadItem.
    // We override its save path before it starts.
    const suggested = item.getFilename() || 'download';
    let safeName = suggested.replace(/[^a-zA-Z0-9._\- ]/g, '_').slice(0, 200);
    if (!safeName) safeName = 'download';

    // Avoid overwriting existing files by adding -1, -2, ... suffix
    let finalPath = path.join(DOWNLOADS_DIR, safeName);
    let i = 1;
    while (fs.existsSync(finalPath)) {
      const ext = path.extname(safeName);
      const base = safeName.slice(0, safeName.length - ext.length);
      finalPath = path.join(DOWNLOADS_DIR, `${base}-${i}${ext}`);
      i++;
    }
    item.setSavePath(finalPath);

    // Notify the renderer when the download finishes.
    item.once('done', (_event, state) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('nexus:download-done', {
          filename: safeName,
          path: finalPath,
          state,
          size: item.getReceivedBytes ? item.getReceivedBytes() : 0
        });
      }
    });
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ===========================================================================
// IPC: System / OS info
// ===========================================================================

ipcMain.handle('system:info', async () => {
  const cpus = os.cpus();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const network = os.networkInterfaces();

  let primaryIp = 'N/A';
  for (const name of Object.keys(network)) {
    for (const iface of network[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        primaryIp = iface.address;
        break;
      }
    }
    if (primaryIp !== 'N/A') break;
  }

  return {
    platform: os.platform(),
    arch: os.arch(),
    hostname: os.hostname(),
    username: os.userInfo().username,
    release: os.release(),
    version: os.version(),
    type: os.type(),
    cpuModel: cpus[0] ? cpus[0].model : 'Unknown',
    cpuCores: cpus.length,
    cpuSpeed: cpus[0] ? cpus[0].speed : 0,
    totalMemory: totalMem,
    freeMemory: freeMem,
    memoryUsagePercent: Math.round(((totalMem - freeMem) / totalMem) * 100),
    primaryIp,
    nodeVersion: process.versions.node,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
    nexusVersion: app.getVersion(),
    nexusPath: USER_DATA_DIR,
    uptime: os.uptime()
  };
});

ipcMain.handle('system:storage', async () => {
  // Best-effort: return home directory size.
  try {
    const homeStat = await fsp.stat(NEXUS_HOME_DIR);
    return {
      homeDir: NEXUS_HOME_DIR,
      homeExists: true
    };
  } catch {
    return { homeDir: NEXUS_HOME_DIR, homeExists: false };
  }
});

// ===========================================================================
// IPC: Window controls (the Nexus desktop drives the BrowserWindow itself,
// but min/max/close for child app windows go through here if needed)
// ===========================================================================

ipcMain.handle('window:close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window:toggleMaximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
    return false;
  }
  mainWindow.maximize();
  return true;
});

ipcMain.handle('window:openExternal', async (_event, url) => {
  if (typeof url !== 'string') return { ok: false, error: 'invalid url' };
  // Basic URL validation
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'unsupported protocol' };
    }
    await shell.openExternal(url);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ===========================================================================
// IPC: File manager (controlled, validated)
// ===========================================================================

const DANGEROUS_WIN_PATH = /^[a-zA-Z]:\\(windows|program files|program files \(x86\)|programdata|system32|syswow64)/i;

function validatePath(p) {
  if (typeof p !== 'string' || p.length === 0 || p.length > 4096) {
    throw new Error('invalid path');
  }
  // Reject null bytes
  if (p.includes('\0')) throw new Error('invalid path');
  // Reject obvious Windows system roots from File Manager writes
  // (we still allow *reading* most places via os.homedir)
  return path.resolve(p);
}

ipcMain.handle('files:list', async (_event, dirPath) => {
  try {
    const target = validatePath(dirPath);
    const stat = await fsp.stat(target).catch(() => null);
    if (!stat) return { ok: false, error: 'path does not exist' };

    // If a file was passed, list its parent.
    const base = stat.isDirectory() ? target : path.dirname(target);

    const entries = await fsp.readdir(base, { withFileTypes: true });
    const items = [];
    for (const entry of entries) {
      try {
        const full = path.join(base, entry.name);
        const s = await fsp.stat(full);
        items.push({
          name: entry.name,
          path: full,
          isDirectory: entry.isDirectory(),
          size: s.size,
          mtime: s.mtimeMs,
          ext: path.extname(entry.name).toLowerCase().replace('.', '')
        });
      } catch {
        // Skip unreadable entries
      }
    }
    items.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return { ok: true, path: base, items };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:home', async () => {
  return os.homedir();
});

ipcMain.handle('files:read', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    const data = await fsp.readFile(target, 'utf8');
    return { ok: true, content: data };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:write', async (_event, filePath, content) => {
  try {
    const target = validatePath(filePath);
    if (DANGEROUS_WIN_PATH.test(target)) {
      return { ok: false, error: 'writes to protected system directories are not allowed' };
    }
    if (typeof content !== 'string') {
      return { ok: false, error: 'content must be a string' };
    }
    if (content.length > 5 * 1024 * 1024) {
      return { ok: false, error: 'content too large (5MB max)' };
    }
    await fsp.writeFile(target, content, 'utf8');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:create', async (_event, dirPath, isFolder) => {
  try {
    const target = validatePath(dirPath);
    if (DANGEROUS_WIN_PATH.test(target)) {
      return { ok: false, error: 'writes to protected system directories are not allowed' };
    }
    if (isFolder) {
      await fsp.mkdir(target, { recursive: true });
    } else {
      await fsp.writeFile(target, '', 'utf8');
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:rename', async (_event, oldPath, newPath) => {
  try {
    const src = validatePath(oldPath);
    const dst = validatePath(newPath);
    if (DANGEROUS_WIN_PATH.test(dst)) {
      return { ok: false, error: 'writes to protected system directories are not allowed' };
    }
    await fsp.rename(src, dst);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:delete', async (_event, targetPath) => {
  try {
    const target = validatePath(targetPath);
    if (DANGEROUS_WIN_PATH.test(target)) {
      return { ok: false, error: 'deletes in protected system directories are not allowed' };
    }
    const stat = await fsp.stat(target);
    if (stat.isDirectory()) {
      await fsp.rm(target, { recursive: true, force: true });
    } else {
      await fsp.unlink(target);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:openExternal', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    await shell.openPath(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:showInFolder', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    shell.showItemInFolder(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('files:pickFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) {
    return { ok: false };
  }
  return { ok: true, path: result.filePaths[0] };
});

// ===========================================================================
// IPC: Downloads (stored in userData/downloads)
ipcMain.handle('downloads:list', async () => {
  try {
    ensureDir(DOWNLOADS_DIR);
    const files = await fsp.readdir(DOWNLOADS_DIR, { withFileTypes: true });
    const items = [];
    for (const f of files) {
      if (!f.isFile()) continue;
      const full = path.join(DOWNLOADS_DIR, f.name);
      const stat = await fsp.stat(full);
      items.push({
        name: f.name,
        path: full,
        size: stat.size,
        mtime: stat.mtimeMs
      });
    }
    items.sort((a, b) => b.mtime - a.mtime);
    return { ok: true, items, dir: DOWNLOADS_DIR };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('downloads:openFolder', async () => {
  try {
    ensureDir(DOWNLOADS_DIR);
    shell.openPath(DOWNLOADS_DIR);
    return { ok: true, path: DOWNLOADS_DIR };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('downloads:open', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    if (!target.startsWith(DOWNLOADS_DIR)) {
      return { ok: false, error: 'file must be inside Nexus downloads directory' };
    }
    await shell.openPath(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('downloads:showInFolder', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    if (!target.startsWith(DOWNLOADS_DIR)) {
      return { ok: false, error: 'file must be inside Nexus downloads directory' };
    }
    shell.showItemInFolder(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('downloads:delete', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    if (!target.startsWith(DOWNLOADS_DIR)) {
      return { ok: false, error: 'file must be inside Nexus downloads directory' };
    }
    await fsp.unlink(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// IPC: Notes (stored in userData/notes)
// ===========================================================================

ipcMain.handle('notes:list', async () => {
  try {
    ensureDir(NOTES_DIR);
    const files = await fsp.readdir(NOTES_DIR);
    const items = [];
    for (const f of files) {
      if (!f.endsWith('.md') && !f.endsWith('.txt')) continue;
      const full = path.join(NOTES_DIR, f);
      const stat = await fsp.stat(full);
      items.push({
        name: f,
        path: full,
        size: stat.size,
        mtime: stat.mtimeMs
      });
    }
    items.sort((a, b) => b.mtime - a.mtime);
    return { ok: true, items };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('notes:read', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    if (!target.startsWith(NOTES_DIR)) {
      return { ok: false, error: 'note path must live inside Nexus notes directory' };
    }
    const data = await fsp.readFile(target, 'utf8');
    return { ok: true, content: data };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('notes:write', async (_event, filePath, content) => {
  try {
    const target = validatePath(filePath);
    if (!target.startsWith(NOTES_DIR)) {
      return { ok: false, error: 'note path must live inside Nexus notes directory' };
    }
    if (typeof content !== 'string') {
      return { ok: false, error: 'content must be a string' };
    }
    if (content.length > 10 * 1024 * 1024) {
      return { ok: false, error: 'note too large (10MB max)' };
    }
    await fsp.writeFile(target, content, 'utf8');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('notes:create', async (_event, name) => {
  try {
    let safe = (typeof name === 'string' ? name : 'untitled').trim();
    if (!safe) safe = 'untitled';
    safe = safe.replace(/[^a-zA-Z0-9._\- ]/g, '_').slice(0, 80);
    if (!safe.endsWith('.md') && !safe.endsWith('.txt')) safe += '.md';
    const target = path.join(NOTES_DIR, safe);
    // Avoid overwrite
    let final = target;
    let i = 1;
    while (fs.existsSync(final)) {
      const ext = path.extname(safe);
      const base = safe.slice(0, safe.length - ext.length);
      final = path.join(NOTES_DIR, `${base}-${i}${ext}`);
      i++;
    }
    await fsp.writeFile(final, `# ${safe.replace(/\.[^.]+$/, '')}\n\n`, 'utf8');
    return { ok: true, path: final, name: path.basename(final) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('notes:rename', async (_event, oldPath, newPath) => {
  try {
    const src = validatePath(oldPath);
    const dst = validatePath(newPath);
    if (!src.startsWith(NOTES_DIR) || !dst.startsWith(NOTES_DIR)) {
      return { ok: false, error: 'note must stay inside Nexus notes directory' };
    }
    await fsp.rename(src, dst);
    return { ok: true, path: dst, name: path.basename(dst) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('notes:delete', async (_event, filePath) => {
  try {
    const target = validatePath(filePath);
    if (!target.startsWith(NOTES_DIR)) {
      return { ok: false, error: 'note must be inside Nexus notes directory' };
    }
    await fsp.unlink(target);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ===========================================================================
// IPC: Terminal (controlled command set, validated, no raw shell)
// ===========================================================================

// Allow-list of commands we will run. Anything else is rejected.
const ALLOWED_COMMANDS = {
  'node-version': () => process.versions.node,
  'npm-version': () => new Promise((resolve) => {
    execFile('npm', ['--version'], { timeout: 5000 }, (err, stdout) => {
      if (err) resolve(`npm: ${err.message}`);
      else resolve(`v${stdout.trim()}`);
    });
  }),
  'python-version': () => new Promise((resolve) => {
    execFile('python', ['--version'], { timeout: 5000 }, (err, stdout, stderr) => {
      if (err) {
        execFile('py', ['--version'], { timeout: 5000 }, (err2, stdout2, stderr2) => {
          if (err2) resolve('Python not installed');
          else resolve((stderr2 || stdout2 || '').trim());
        });
        return;
      }
      resolve((stderr || stdout || '').trim());
    });
  }),
  'ping-localhost': () => new Promise((resolve) => {
    execFile('ping', ['-n', '4', '127.0.0.1'], { timeout: 8000 }, (err, stdout) => {
      resolve(stdout || (err ? err.message : ''));
    });
  }),
  'ipconfig': () => new Promise((resolve) => {
    execFile('ipconfig', ['/all'], { timeout: 8000 }, (err, stdout) => {
      if (err) resolve(err.message);
      else resolve(stdout);
    });
  }),
  'whoami': () => os.userInfo().username,
  'hostname': () => os.hostname(),
  'pwd': () => process.cwd(),
  'date': () => new Date().toString(),
  'cls': () => '__CLEAR__',
  'clear': () => '__CLEAR__',
  'help': () => [
    'Nexus Terminal - safe local commands only',
    '',
    'Available commands:',
    '  node-version     Show Node.js version',
    '  npm-version      Show npm version',
    '  python-version   Show Python version',
    '  ping-localhost   Ping 127.0.0.1',
    '  ipconfig         Show network configuration',
    '  whoami           Current user',
    '  hostname         Computer name',
    '  pwd              Working directory',
    '  date             Current date/time',
    '  clear / cls      Clear the screen',
    '  help             This help text',
    '  echo <text>      Print text',
    '',
    'Anything else is blocked for safety.'
  ].join('\n'),
  'echo': (args) => args.join(' ')
};

ipcMain.handle('term:run', async (_event, rawLine) => {
  if (typeof rawLine !== 'string') {
    return { ok: false, output: 'invalid command' };
  }
  const trimmed = rawLine.trim();
  if (!trimmed) return { ok: true, output: '' };

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  if (!Object.prototype.hasOwnProperty.call(ALLOWED_COMMANDS, cmd)) {
    return {
      ok: false,
      output: `'${cmd}' is not in the Nexus command allow-list.\nType 'help' to see what is available.`
    };
  }

  try {
    const result = await ALLOWED_COMMANDS[cmd](args);
    if (result === '__CLEAR__') return { ok: true, output: '', clear: true };
    return { ok: true, output: String(result) };
  } catch (err) {
    return { ok: false, output: 'Error: ' + err.message };
  }
});

// ===========================================================================
// IPC: Settings (stored in userData/settings.json)
// ===========================================================================

const SETTINGS_FILE = path.join(USER_DATA_DIR, 'settings.json');

const DEFAULT_SETTINGS = {
  theme: 'terminal-green',
  accent: '#00ff88',
  fontSize: 14,
  wallpaper: 'default',
  pin: ''
};

function readSettings() {
  try {
    const data = fs.readFileSync(SETTINGS_FILE, 'utf8');
    return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeSettings(obj) {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(obj, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('settings write failed', err);
    return false;
  }
}

ipcMain.handle('settings:get', async () => readSettings());
ipcMain.handle('settings:set', async (_event, partial) => {
  const current = readSettings();
  const merged = { ...current, ...(partial || {}) };
  writeSettings(merged);
  return merged;
});

// ===========================================================================
// IPC: Notifications (Electron native notifications)
// ===========================================================================

ipcMain.handle('notify:show', async (_event, { title, body }) => {
  try {
    const { Notification } = require('electron');
    if (!Notification.isSupported()) return { ok: false, error: 'notifications unsupported' };
    const n = new Notification({
      title: title || 'Nexus OS',
      body: body || '',
      silent: false
    });
    n.show();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ===========================================================================
// IPC: Lock screen / PIN
// ===========================================================================

ipcMain.handle('lock:getPin', async () => {
  const s = readSettings();
  return s.pin || '';
});

ipcMain.handle('lock:setPin', async (_event, pin) => {
  if (typeof pin !== 'string' || pin.length > 32) {
    return { ok: false, error: 'invalid pin' };
  }
  const s = readSettings();
  s.pin = pin;
  writeSettings(s);
  return { ok: true };
});

// ===========================================================================
// IPC: Placeholder for external apps (Gang Chat, Security Lab, Whiteboard)
// ===========================================================================

ipcMain.handle('external:open', async (_event, which) => {
  // For now, just open the placeholder URL in the system browser.
  // Replace these with electron.loadFile() to embedded apps when ready.
  const targets = {
    'gangchat': 'https://example.com/gang-chat-placeholder',
    'security': 'https://example.com/security-lab-placeholder',
    'whiteboard': 'https://example.com/whiteboard-placeholder'
  };
  const url = targets[which];
  if (!url) return { ok: false, error: 'unknown external app' };
  await shell.openExternal(url);
  return { ok: true, url };
});

// ===========================================================================
// IPC: Editor save/open (uses same files module, but with project root allow-list)
// ===========================================================================

// (re-uses files:read / files:write from above)

// ===========================================================================
// Startup logging
// ===========================================================================

console.log('Nexus OS main process started.');
console.log('  - Platform:', process.platform);
console.log('  - Node:', process.versions.node);
console.log('  - Electron:', process.versions.electron);
console.log('  - UserData:', USER_DATA_DIR);
