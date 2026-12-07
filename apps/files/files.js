/**
 * Nexus OS - Files app
 *
 * Browses local folders. All filesystem access goes through the IPC bridge
 * in preload.js, which validates paths and refuses writes/deletes under
 * Windows system roots.
 */

const FilesApp = {
  id: 'files',
  title: 'Files',
  icon: '📁',

  factory(container, ctx) {
    const state = {
      currentPath: null,
      items: [],
      history: [],
      future: [],
      selected: null
    };

    const root = document.createElement('div');
    root.className = 'files-app';
    root.innerHTML = `
      <div class="files-toolbar">
        <button class="files-toolbar-btn" data-action="back" title="Back">←</button>
        <button class="files-toolbar-btn" data-action="forward" title="Forward">→</button>
        <button class="files-toolbar-btn" data-action="up" title="Up">↑</button>
        <input class="files-path" readonly />
        <button class="files-toolbar-btn" data-action="refresh" title="Refresh">⟳</button>
        <button class="files-toolbar-btn" data-action="home" title="Home">🏠</button>
        <button class="files-toolbar-btn" data-action="pick" title="Choose folder">📂</button>
        <button class="files-toolbar-btn" data-action="newfile" title="New file">+ 📄</button>
        <button class="files-toolbar-btn" data-action="newfolder" title="New folder">+ 📁</button>
        <button class="files-toolbar-btn" data-action="rename" title="Rename">✎</button>
        <button class="files-toolbar-btn" data-action="delete" title="Delete">🗑</button>
        <button class="files-toolbar-btn" data-action="open" title="Open">▶</button>
      </div>
      <div class="files-list">
        <div class="files-row files-row-header">
          <div></div>
          <div>Name</div>
          <div>Size</div>
          <div>Type</div>
          <div>Modified</div>
        </div>
        <div class="files-rows"></div>
      </div>
      <div class="files-status">Ready</div>
    `;
    container.appendChild(root);

    const pathInput = root.querySelector('.files-path');
    const rowsEl = root.querySelector('.files-rows');
    const status = root.querySelector('.files-status');

    const setStatus = (text) => { status.textContent = text; };

    const navigate = async (target, pushHistory = true) => {
      if (!target) return;
      if (pushHistory && state.currentPath) {
        state.history.push(state.currentPath);
        state.future = [];
      }
      state.currentPath = target;
      pathInput.value = target;
      await refresh();
    };

    const refresh = async () => {
      if (!state.currentPath) {
        const home = await window.nexus.files.home();
        await navigate(home, false);
        return;
      }
      setStatus('Loading...');
      const res = await window.nexus.files.list(state.currentPath);
      if (!res.ok) {
        setStatus('Error: ' + res.error);
        state.items = [];
      } else {
        state.items = res.items;
        setStatus(`${res.items.length} item(s) in ${res.path}`);
      }
      render();
    };

    const render = () => {
      rowsEl.innerHTML = '';
      state.selected = null;
      for (const item of state.items) {
        const row = document.createElement('div');
        row.className = 'files-row';
        const icon = item.isDirectory ? '📁' : this._fileIcon(item.ext);
        const size = item.isDirectory ? '—' : this._humanSize(item.size);
        const type = item.isDirectory ? 'Folder' : (item.ext ? item.ext.toUpperCase() : 'File');
        const mtime = new Date(item.mtime).toLocaleString();
        row.innerHTML = `
          <div class="files-row-icon">${icon}</div>
          <div class="files-row-name">${this._escape(item.name)}</div>
          <div>${size}</div>
          <div>${this._escape(type)}</div>
          <div>${this._escape(mtime)}</div>
        `;
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          rowsEl.querySelectorAll('.files-row.selected').forEach((r) => r.classList.remove('selected'));
          row.classList.add('selected');
          state.selected = item;
        });
        row.addEventListener('dblclick', () => {
          if (item.isDirectory) navigate(item.path);
          else window.nexus.files.openExternal(item.path);
        });
        rowsEl.appendChild(row);
      }
    };

    // Toolbar actions
    root.querySelector('[data-action="back"]').addEventListener('click', () => {
      if (state.history.length === 0) return;
      const prev = state.history.pop();
      state.future.push(state.currentPath);
      navigate(prev, false);
    });
    root.querySelector('[data-action="forward"]').addEventListener('click', () => {
      if (state.future.length === 0) return;
      const next = state.future.pop();
      state.history.push(state.currentPath);
      navigate(next, false);
    });
    root.querySelector('[data-action="up"]').addEventListener('click', () => {
      if (!state.currentPath) return;
      const sep = state.currentPath.includes('\\') ? '\\' : '/';
      const parent = state.currentPath.split(sep).slice(0, -1).join(sep) || sep;
      navigate(parent);
    });
    root.querySelector('[data-action="refresh"]').addEventListener('click', refresh);
    root.querySelector('[data-action="home"]').addEventListener('click', async () => {
      const home = await window.nexus.files.home();
      navigate(home);
    });
    root.querySelector('[data-action="pick"]').addEventListener('click', async () => {
      const res = await window.nexus.files.pickFolder();
      if (res.ok) navigate(res.path);
    });
    root.querySelector('[data-action="newfile"]').addEventListener('click', () => createNew(false));
    root.querySelector('[data-action="newfolder"]').addEventListener('click', () => createNew(true));
    root.querySelector('[data-action="rename"]').addEventListener('click', () => doRename());
    root.querySelector('[data-action="delete"]').addEventListener('click', () => doDelete());
    root.querySelector('[data-action="open"]').addEventListener('click', () => doOpen());

    async function createNew(isFolder) {
      if (!state.currentPath) return;
      const name = prompt(isFolder ? 'New folder name:' : 'New file name (with extension):', isFolder ? 'New Folder' : 'new.txt');
      if (!name) return;
      const sep = state.currentPath.includes('\\') ? '\\' : '/';
      const target = state.currentPath.replace(/[\\/]+$/, '') + sep + name.trim();
      const res = await window.nexus.files.create(target, isFolder);
      if (res.ok) {
        await refresh();
        window.nexusNotify?.show('Files', `${isFolder ? 'Folder' : 'File'} created.`);
      } else {
        window.nexusNotify?.show('Files', `Create failed: ${res.error}`);
      }
    }

    async function doRename() {
      if (!state.selected) {
        window.nexusNotify?.show('Files', 'Select an item first.');
        return;
      }
      const newName = prompt('Rename to:', state.selected.name);
      if (!newName || newName === state.selected.name) return;
      const sep = state.selected.path.includes('\\') ? '\\' : '/';
      const dir = state.selected.path.split(sep).slice(0, -1).join(sep);
      const target = dir + sep + newName.trim();
      const res = await window.nexus.files.rename(state.selected.path, target);
      if (res.ok) {
        await refresh();
        window.nexusNotify?.show('Files', 'Renamed.');
      } else {
        window.nexusNotify?.show('Files', `Rename failed: ${res.error}`);
      }
    }

    async function doDelete() {
      if (!state.selected) {
        window.nexusNotify?.show('Files', 'Select an item first.');
        return;
      }
      if (!confirm(`Delete "${state.selected.name}"? This cannot be undone.`)) return;
      const res = await window.nexus.files.delete(state.selected.path);
      if (res.ok) {
        await refresh();
        window.nexusNotify?.show('Files', 'Deleted.');
      } else {
        window.nexusNotify?.show('Files', `Delete failed: ${res.error}`);
      }
    }

    function doOpen() {
      if (!state.selected) return;
      if (state.selected.isDirectory) navigate(state.selected.path);
      else window.nexus.files.openExternal(state.selected.path);
    }

    // Initial: open home
    (async () => { await refresh(); })();

    return {
      update() {},
      dispose() {}
    };
  },

  _fileIcon(ext) {
    const map = {
      'txt': '📄', 'md': '📄',
      'js': '🟨', 'ts': '🟦', 'py': '🐍', 'json': '🟧', 'html': '🌐', 'css': '🎨',
      'png': '🖼', 'jpg': '🖼', 'jpeg': '🖼', 'gif': '🖼', 'svg': '🖼',
      'mp3': '🎵', 'wav': '🎵', 'mp4': '🎬',
      'pdf': '📕', 'zip': '🗜', 'exe': '⚙'
    };
    return map[ext] || '📄';
  },

  _humanSize(bytes) {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return n.toFixed(n < 10 ? 1 : 0) + ' ' + units[i];
  },

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
};

window.registerApp(FilesApp);
