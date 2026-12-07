/**
 * Nexus OS - Preload
 *
 * This script runs in a privileged context but talks to the renderer only
 * through contextBridge. The renderer never sees `require`, `process`, or
 * `fs`. Every method here is a thin wrapper over an IPC handler in main.js.
 */

'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Whitelisted event channels (renderer -> main direction is invoke/handle only,
// so this only matters for main -> renderer pushes).
const ALLOWED_PUSH_CHANNELS = new Set([
  'nexus:notify',
  'nexus:lock',
  'nexus:download-done'
]);

contextBridge.exposeInMainWorld('nexus', {
  // -----------------------------------------------------------------------
  // System info
  // -----------------------------------------------------------------------
  system: {
    info: () => ipcRenderer.invoke('system:info'),
    storage: () => ipcRenderer.invoke('system:storage')
  },

  // -----------------------------------------------------------------------
  // Window controls (the main BrowserWindow)
  // -----------------------------------------------------------------------
  window: {
    close: () => ipcRenderer.invoke('window:close'),
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggleMaximize'),
    openExternal: (url) => ipcRenderer.invoke('window:openExternal', url)
  },

  // -----------------------------------------------------------------------
  // File manager
  // -----------------------------------------------------------------------
  files: {
    home: () => ipcRenderer.invoke('files:home'),
    list: (dir) => ipcRenderer.invoke('files:list', dir),
    read: (path) => ipcRenderer.invoke('files:read', path),
    write: (path, content) => ipcRenderer.invoke('files:write', path, content),
    create: (path, isFolder) => ipcRenderer.invoke('files:create', path, isFolder),
    rename: (oldPath, newPath) => ipcRenderer.invoke('files:rename', oldPath, newPath),
    delete: (path) => ipcRenderer.invoke('files:delete', path),
    openExternal: (path) => ipcRenderer.invoke('files:openExternal', path),
    showInFolder: (path) => ipcRenderer.invoke('files:showInFolder', path),
    pickFolder: () => ipcRenderer.invoke('files:pickFolder')
  },

  // -----------------------------------------------------------------------
  // Notes
  // -----------------------------------------------------------------------
  notes: {
    list: () => ipcRenderer.invoke('notes:list'),
    read: (path) => ipcRenderer.invoke('notes:read', path),
    write: (path, content) => ipcRenderer.invoke('notes:write', path, content),
    create: (name) => ipcRenderer.invoke('notes:create', name),
    rename: (oldPath, newPath) => ipcRenderer.invoke('notes:rename', oldPath, newPath),
    delete: (path) => ipcRenderer.invoke('notes:delete', path)
  },

  // -----------------------------------------------------------------------
  // Terminal (allow-listed commands only)
  // -----------------------------------------------------------------------
  term: {
    run: (line) => ipcRenderer.invoke('term:run', line)
  },

  // -----------------------------------------------------------------------
  // Settings
  // -----------------------------------------------------------------------
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (partial) => ipcRenderer.invoke('settings:set', partial)
  },

  // -----------------------------------------------------------------------
  // Notifications
  // -----------------------------------------------------------------------
  notify: {
    show: (title, body) => ipcRenderer.invoke('notify:show', { title, body })
  },

  // -----------------------------------------------------------------------
  // Lock
  // -----------------------------------------------------------------------
  lock: {
    getPin: () => ipcRenderer.invoke('lock:getPin'),
    setPin: (pin) => ipcRenderer.invoke('lock:setPin', pin)
  },

  // -----------------------------------------------------------------------
  // External apps (placeholders for now)
  // -----------------------------------------------------------------------
  external: {
    open: (which) => ipcRenderer.invoke('external:open', which)
  },

  // -----------------------------------------------------------------------
  // Downloads (saved into userData/downloads/)
  // -----------------------------------------------------------------------
  downloads: {
    list: () => ipcRenderer.invoke('downloads:list'),
    openFolder: () => ipcRenderer.invoke('downloads:openFolder'),
    open: (path) => ipcRenderer.invoke('downloads:open', path),
    showInFolder: (path) => ipcRenderer.invoke('downloads:showInFolder', path),
    delete: (path) => ipcRenderer.invoke('downloads:delete', path)
  },

  // -----------------------------------------------------------------------
  // Push events from main (whitelisted)
  // -----------------------------------------------------------------------
  on: (channel, handler) => {
    if (!ALLOWED_PUSH_CHANNELS.has(channel)) return () => {};
    const wrapped = (_event, ...args) => handler(...args);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },

  // Version info exposed to renderer.
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron
  }
});
