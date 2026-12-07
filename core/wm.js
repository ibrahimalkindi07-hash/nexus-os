/**
 * Nexus OS - Window Manager
 *
 * Responsibilities:
 *   - Spawn / destroy / focus / minimize / maximize app windows
 *   - Drag & resize
 *   - Z-index stacking
 *   - Taskbar reflection
 *
 * Exposes a single global `nexusWm`.
 */

const Z_BASE = 100;
const TASKBAR_HEIGHT = 44;

class WindowManager {
  constructor() {
    this.windows = new Map();        // appId -> WindowState
    this.nextId = 1;
    this.zCounter = Z_BASE;
    this.focusedId = null;
    this.host = document.getElementById('windows-layer');
    this.template = document.getElementById('window-template');
    this.taskbarEl = document.getElementById('taskbar-apps');

    this._bindGlobalListeners();
  }

  _bindGlobalListeners() {
    document.addEventListener('mousedown', (e) => {
      // Click outside any window -> defocus visuals
    });
  }

  /**
   * Open (or focus existing) window for an app.
   * app: { id, title, icon, factory(container) -> { update?, dispose? } }
   */
  open(app, opts = {}) {
    // If already open, just focus / restore.
    if (this.windows.has(app.id)) {
      const ws = this.windows.get(app.id);
      if (ws.state === 'minimized') this._restore(ws);
      this._focus(ws);
      return ws;
    }

    const node = this.template.content.firstElementChild.cloneNode(true);
    node.style.zIndex = String(this.zCounter++);

    const width = opts.width || 720;
    const height = opts.height || 480;
    const hostRect = this.host.getBoundingClientRect();

    const x = opts.x ?? Math.max(20, (hostRect.width - width) / 2 + (this.nextId * 12) % 200);
    const y = opts.y ?? Math.max(20, (hostRect.height - height) / 2 + (this.nextId * 12) % 200);

    node.style.left = x + 'px';
    node.style.top = y + 'px';
    node.style.width = width + 'px';
    node.style.height = height + 'px';

    node.querySelector('.window-title').textContent = app.title || app.id;
    if (app.icon) node.querySelector('.window-icon').textContent = app.icon;

    const body = node.querySelector('.window-body');

    // Build app
    let appInstance = null;
    try {
      appInstance = app.factory(body, { winId: this.nextId });
    } catch (err) {
      body.innerHTML = `<pre style="padding:16px;color:#ff4d4d;">App failed to start:\n${err.message}</pre>`;
      console.error('App factory error', err);
    }

    const ws = {
      id: this.nextId++,
      appId: app.id,
      node,
      body,
      title: app.title || app.id,
      icon: app.icon || '▣',
      state: 'normal',
      prevRect: null,
      appInstance
    };
    this.windows.set(app.id, ws);

    this.host.appendChild(node);

    this._bindWindowEvents(ws);
    this._focus(ws);
    this._addTaskbarEntry(ws);
    return ws;
  }

  close(appId) {
    const ws = this.windows.get(appId);
    if (!ws) return;
    try { ws.appInstance?.dispose?.(); } catch (e) { console.error(e); }
    ws.node.remove();
    this._removeTaskbarEntry(ws);
    this.windows.delete(appId);
    if (this.focusedId === ws.id) this.focusedId = null;
  }

  closeAll() {
    for (const id of [...this.windows.keys()]) this.close(id);
  }

  _bindWindowEvents(ws) {
    const node = ws.node;
    const titlebar = node.querySelector('.window-titlebar');

    // Drag
    let dragging = false;
    let dragOffX = 0, dragOffY = 0;
    titlebar.addEventListener('mousedown', (e) => {
      if (e.target.closest('.window-controls')) return;
      dragging = true;
      const r = node.getBoundingClientRect();
      dragOffX = e.clientX - r.left;
      dragOffY = e.clientY - r.top;
      this._focus(ws);
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!dragging || ws.state === 'maximized') return;
      const hostRect = this.host.getBoundingClientRect();
      let nx = e.clientX - dragOffX - hostRect.left;
      let ny = e.clientY - dragOffY - hostRect.top;
      // Clamp
      nx = Math.max(-32, Math.min(hostRect.width - 60, nx));
      ny = Math.max(0, Math.min(hostRect.height - 32, ny));
      node.style.left = nx + 'px';
      node.style.top = ny + 'px';
    });

    document.addEventListener('mouseup', () => { dragging = false; });

    // Focus on body click
    node.addEventListener('mousedown', () => this._focus(ws));

    // Resize
    const handles = node.querySelectorAll('.window-resize-handle');
    handles.forEach((h) => {
      let resizing = false;
      let startX = 0, startY = 0;
      let startW = 0, startH = 0;
      h.addEventListener('mousedown', (e) => {
        if (ws.state === 'maximized') return;
        resizing = true;
        startX = e.clientX;
        startY = e.clientY;
        startW = node.offsetWidth;
        startH = node.offsetHeight;
        this._focus(ws);
        e.preventDefault();
        e.stopPropagation();
      });
      document.addEventListener('mousemove', (e) => {
        if (!resizing) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (h.classList.contains('window-resize-handle-se')) {
          node.style.width = Math.max(280, startW + dx) + 'px';
          node.style.height = Math.max(180, startH + dy) + 'px';
        } else if (h.classList.contains('window-resize-handle-e')) {
          node.style.width = Math.max(280, startW + dx) + 'px';
        } else if (h.classList.contains('window-resize-handle-s')) {
          node.style.height = Math.max(180, startH + dy) + 'px';
        }
      });
      document.addEventListener('mouseup', () => { resizing = false; });
    });

    // Controls
    node.querySelector('.window-btn-close').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close(ws.appId);
    });
    node.querySelector('.window-btn-minimize').addEventListener('click', (e) => {
      e.stopPropagation();
      this._minimize(ws);
    });
    node.querySelector('.window-btn-maximize').addEventListener('click', (e) => {
      e.stopPropagation();
      this._toggleMaximize(ws);
    });

    // Double-click titlebar = maximize/restore
    titlebar.addEventListener('dblclick', (e) => {
      if (e.target.closest('.window-controls')) return;
      this._toggleMaximize(ws);
    });
  }

  _focus(ws) {
    if (!ws) return;
    // Bring to front
    ws.node.style.zIndex = String(this.zCounter++);
    // Visual
    for (const other of this.windows.values()) {
      other.node.classList.remove('focused');
    }
    ws.node.classList.add('focused');
    this.focusedId = ws.id;
    // Taskbar active state
    document.querySelectorAll('.taskbar-app').forEach((el) => {
      el.classList.toggle('active', el.dataset.appId === ws.appId);
    });
  }

  _minimize(ws) {
    ws.state = 'minimized';
    ws.node.classList.add('minimized');
    document.querySelectorAll('.taskbar-app').forEach((el) => {
      if (el.dataset.appId === ws.appId) el.classList.remove('active');
    });
  }

  _restore(ws) {
    ws.state = 'normal';
    ws.node.classList.remove('minimized');
  }

  _toggleMaximize(ws) {
    if (ws.state === 'maximized') {
      ws.state = 'normal';
      ws.node.classList.remove('maximized');
      if (ws.prevRect) {
        ws.node.style.left = ws.prevRect.left;
        ws.node.style.top = ws.prevRect.top;
        ws.node.style.width = ws.prevRect.width;
        ws.node.style.height = ws.prevRect.height;
      }
    } else {
      ws.prevRect = {
        left: ws.node.style.left,
        top: ws.node.style.top,
        width: ws.node.style.width,
        height: ws.node.style.height
      };
      ws.state = 'maximized';
      ws.node.classList.add('maximized');
      ws.node.style.left = '0px';
      ws.node.style.top = '0px';
      ws.node.style.width = '100%';
      ws.node.style.height = 'calc(100% - 0px)';
    }
  }

  _addTaskbarEntry(ws) {
    const el = document.createElement('div');
    el.className = 'taskbar-app active';
    el.dataset.appId = ws.appId;
    el.title = ws.title;
    el.innerHTML = `<span>${ws.icon}</span><span>${this._escape(ws.title)}</span>`;
    el.addEventListener('click', () => {
      if (ws.state === 'minimized') {
        this._restore(ws);
        this._focus(ws);
      } else if (this.focusedId === ws.id) {
        this._minimize(ws);
      } else {
        this._focus(ws);
      }
    });
    this.taskbarEl.appendChild(el);
  }

  _removeTaskbarEntry(ws) {
    const el = this.taskbarEl.querySelector(`[data-app-id="${ws.appId}"]`);
    if (el) el.remove();
  }

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
}

window.nexusWm = new WindowManager();
