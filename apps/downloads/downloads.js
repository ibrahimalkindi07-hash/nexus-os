/**
 * Nexus OS - Downloads app
 *
 * Lists everything downloaded inside Nexus OS. Downloads from the Browser
 * automatically land in this folder (the main process intercepts them).
 */

const DownloadsApp = {
  id: 'downloads',
  title: 'Downloads',
  icon: '📥',

  factory(container) {
    const state = { items: [] };

    const root = document.createElement('div');
    root.className = 'downloads-app';
    root.innerHTML = `
      <div class="downloads-toolbar">
        <button data-action="refresh">⟳ Refresh</button>
        <button data-action="open-folder">📂 Open Folder</button>
        <button data-action="show">👁 Show in Folder</button>
        <button data-action="open">▶ Open</button>
        <button data-action="delete">🗑 Delete</button>
        <span class="downloads-info" id="downloads-info"></span>
      </div>
      <div class="downloads-list">
        <div class="downloads-row downloads-row-header">
          <div></div>
          <div>Name</div>
          <div>Size</div>
          <div>Downloaded</div>
        </div>
        <div class="downloads-rows" id="downloads-rows"></div>
      </div>
      <div class="downloads-status" id="downloads-status">Ready</div>
    `;
    container.appendChild(root);

    const rowsEl = root.querySelector('#downloads-rows');
    const statusEl = root.querySelector('#downloads-status');
    const infoEl = root.querySelector('#downloads-info');
    let selected = null;

    const humanSize = (b) => {
      if (!b && b !== 0) return '\u2014';
      const u = ['B','KB','MB','GB'];
      let i = 0, n = b;
      while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
      return n.toFixed(i === 0 ? 0 : 1) + ' ' + u[i];
    };

    const render = () => {
      rowsEl.innerHTML = '';
      selected = null;
      for (const item of state.items) {
        const row = document.createElement('div');
        row.className = 'downloads-row';
        const ext = (item.name.split('.').pop() || '').toLowerCase();
        const icon = iconForExt(ext);
        row.innerHTML = `
          <div class="downloads-row-icon">${icon}</div>
          <div class="downloads-row-name">${escapeHtml(item.name)}</div>
          <div>${humanSize(item.size)}</div>
          <div>${new Date(item.mtime).toLocaleString()}</div>
        `;
        row.addEventListener('click', () => {
          rowsEl.querySelectorAll('.selected').forEach((r) => r.classList.remove('selected'));
          row.classList.add('selected');
          selected = item;
        });
        row.addEventListener('dblclick', () => window.nexus.downloads.open(item.path));
        rowsEl.appendChild(row);
      }
      infoEl.textContent = state.items.length + ' file(s) in Nexus downloads';
    };

    const refresh = async () => {
      statusEl.textContent = 'Refreshing...';
      const res = await window.nexus.downloads.list();
      if (!res.ok) {
        statusEl.textContent = 'Error: ' + res.error;
        return;
      }
      state.items = res.items;
      statusEl.textContent = 'Ready';
      render();
    };

    root.querySelector('[data-action="refresh"]').addEventListener('click', refresh);
    root.querySelector('[data-action="open-folder"]').addEventListener('click', () => window.nexus.downloads.openFolder());
    root.querySelector('[data-action="show"]').addEventListener('click', () => {
      if (!selected) { window.nexusNotify?.show('Downloads', 'Select a file first.'); return; }
      window.nexus.downloads.showInFolder(selected.path);
    });
    root.querySelector('[data-action="open"]').addEventListener('click', async () => {
      if (!selected) { window.nexusNotify?.show('Downloads', 'Select a file first.'); return; }
      const res = await window.nexus.downloads.open(selected.path);
      if (!res.ok) window.nexusNotify?.show('Downloads', 'Open failed: ' + res.error);
    });
    root.querySelector('[data-action="delete"]').addEventListener('click', async () => {
      if (!selected) { window.nexusNotify?.show('Downloads', 'Select a file first.'); return; }
      if (!confirm('Delete "' + selected.name + '"?')) return;
      const res = await window.nexus.downloads.delete(selected.path);
      if (res.ok) {
        window.nexusNotify?.show('Downloads', 'Deleted.');
        refresh();
      } else {
        window.nexusNotify?.show('Downloads', 'Delete failed: ' + res.error);
      }
    });

    // Listen for new-download notifications from main process
    const off = window.nexus.on('nexus:download-done', (info) => {
      window.nexusNotify?.show('Downloads', 'Saved: ' + info.filename);
      // Auto-refresh if this window is currently visible
      refresh();
    });

    refresh();

    return {
      dispose() {
        if (typeof off === 'function') off();
      }
    };
  }
};

function iconForExt(ext) {
  const map = {
    'pdf': '📕', 'zip': '🗜', 'rar': '🗜', '7z': '🗜',
    'exe': '⚙', 'msi': '⚙',
    'png': '🖼', 'jpg': '🖼', 'jpeg': '🖼', 'gif': '🖼', 'svg': '🖼', 'webp': '🖼',
    'mp3': '🎵', 'wav': '🎵', 'flac': '🎵', 'aac': '🎵', 'ogg': '🎵',
    'mp4': '🎬', 'mkv': '🎬', 'mov': '🎬', 'avi': '🎬', 'webm': '🎬',
    'txt': '📄', 'md': '📄', 'log': '📄',
    'js': '🟨', 'ts': '🟦', 'py': '🐍', 'html': '🌐', 'css': '🎨', 'json': '🟧'
  };
  return map[ext] || '📄';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

window.registerApp(DownloadsApp);
