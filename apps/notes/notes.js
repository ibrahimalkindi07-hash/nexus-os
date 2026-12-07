/**
 * Nexus OS - Notes app
 *
 * Local notes stored in userData/notes. Auto-saves with debounce.
 */

const NotesApp = {
  id: 'notes',
  title: 'Notes',
  icon: '📝',

  factory(container) {
    const state = {
      items: [],
      active: null,         // currently open note path
      content: '',
      dirty: false,
      saveTimer: null,
      filter: ''
    };

    const root = document.createElement('div');
    root.className = 'notes-app';
    root.innerHTML = `
      <div class="notes-sidebar">
        <div class="notes-sidebar-header">
          <button data-action="new">+ New</button>
          <button data-action="delete" title="Delete note">🗑</button>
        </div>
        <input class="notes-search" placeholder="Search notes..." />
        <div class="notes-list"></div>
      </div>
      <div class="notes-main">
        <div class="notes-main-toolbar">
          <button data-action="save">💾 Save</button>
          <button data-action="rename">✎ Rename</button>
          <span class="notes-main-name">No note selected</span>
          <span class="notes-main-status"></span>
        </div>
        <textarea class="notes-textarea" placeholder="Start writing..."></textarea>
        <div class="notes-empty">Select a note or create a new one.</div>
      </div>
    `;
    container.appendChild(root);

    const listEl = root.querySelector('.notes-list');
    const searchEl = root.querySelector('.notes-search');
    const textEl = root.querySelector('.notes-textarea');
    const emptyEl = root.querySelector('.notes-empty');
    const nameEl = root.querySelector('.notes-main-name');
    const statusEl = root.querySelector('.notes-main-status');

    const setStatus = (text, kind = '') => {
      statusEl.textContent = text;
      statusEl.style.color = kind === 'err' ? 'var(--nexus-red)' : (kind === 'ok' ? 'var(--accent)' : '');
    };

    const renderList = () => {
      const f = state.filter.toLowerCase();
      listEl.innerHTML = '';
      const filtered = state.items.filter((it) => it.name.toLowerCase().includes(f));
      if (filtered.length === 0) {
        listEl.innerHTML = '<div style="padding:12px;color:var(--nexus-fg);opacity:0.5;font-size:11px;">No notes</div>';
        return;
      }
      for (const item of filtered) {
        const el = document.createElement('div');
        el.className = 'notes-list-item' + (state.active === item.path ? ' active' : '');
        el.innerHTML = `
          <div class="notes-list-item-name">${this._escape(item.name)}</div>
          <div class="notes-list-item-meta">${this._humanSize(item.size)} · ${new Date(item.mtime).toLocaleString()}</div>
        `;
        el.addEventListener('click', () => openNote(item));
        listEl.appendChild(el);
      }
    };

    const refreshList = async () => {
      const res = await window.nexus.notes.list();
      if (res.ok) {
        state.items = res.items;
        renderList();
      } else {
        setStatus('List failed: ' + res.error, 'err');
      }
    };

    const openNote = async (item) => {
      if (state.dirty && state.active) {
        await flushSave();
      }
      const res = await window.nexus.notes.read(item.path);
      if (!res.ok) {
        setStatus('Read failed: ' + res.error, 'err');
        return;
      }
      state.active = item.path;
      state.content = res.content;
      state.dirty = false;
      textEl.value = res.content;
      nameEl.textContent = item.name;
      emptyEl.style.display = 'none';
      textEl.style.display = '';
      setStatus('Loaded');
      renderList();
      textEl.focus();
    };

    const saveActive = async () => {
      if (!state.active) return { ok: false, error: 'no active note' };
      const res = await window.nexus.notes.write(state.active, textEl.value);
      if (res.ok) {
        state.dirty = false;
        setStatus('Saved ' + new Date().toLocaleTimeString(), 'ok');
        await refreshList();
      } else {
        setStatus('Save failed: ' + res.error, 'err');
      }
      return res;
    };

    const flushSave = () => new Promise((resolve) => {
      if (state.saveTimer) clearTimeout(state.saveTimer);
      state.saveTimer = setTimeout(async () => {
        const res = await saveActive();
        resolve(res);
      }, 0);
    });

    // Events
    root.querySelector('[data-action="new"]').addEventListener('click', async () => {
      const res = await window.nexus.notes.create('untitled');
      if (res.ok) {
        await refreshList();
        await openNote({ name: res.name, path: res.path });
        window.nexusNotify?.show('Notes', 'New note created.');
      } else {
        window.nexusNotify?.show('Notes', 'Create failed: ' + res.error);
      }
    });

    root.querySelector('[data-action="delete"]').addEventListener('click', async () => {
      if (!state.active) {
        window.nexusNotify?.show('Notes', 'Open a note first.');
        return;
      }
      if (!confirm('Delete this note?')) return;
      const res = await window.nexus.notes.delete(state.active);
      if (res.ok) {
        state.active = null;
        textEl.value = '';
        nameEl.textContent = 'No note selected';
        emptyEl.style.display = '';
        textEl.style.display = 'none';
        await refreshList();
        window.nexusNotify?.show('Notes', 'Deleted.');
      } else {
        window.nexusNotify?.show('Notes', 'Delete failed: ' + res.error);
      }
    });

    root.querySelector('[data-action="save"]').addEventListener('click', () => saveActive());

    root.querySelector('[data-action="rename"]').addEventListener('click', async () => {
      if (!state.active) return;
      const oldName = state.active.split(/[\\/]/).pop();
      const newName = prompt('Rename to:', oldName);
      if (!newName || newName === oldName) return;
      const sep = state.active.includes('\\') ? '\\' : '/';
      const dir = state.active.split(sep).slice(0, -1).join(sep);
      const newPath = dir + sep + newName.trim();
      const res = await window.nexus.notes.rename(state.active, newPath);
      if (res.ok) {
        state.active = res.path;
        nameEl.textContent = res.name;
        await refreshList();
        window.nexusNotify?.show('Notes', 'Renamed.');
      } else {
        window.nexusNotify?.show('Notes', 'Rename failed: ' + res.error);
      }
    });

    searchEl.addEventListener('input', (e) => {
      state.filter = e.target.value;
      renderList();
    });

    textEl.addEventListener('input', () => {
      state.dirty = true;
      setStatus('Unsaved changes');
      // Debounced auto-save
      if (state.saveTimer) clearTimeout(state.saveTimer);
      state.saveTimer = setTimeout(() => saveActive(), 1200);
    });

    // Ctrl+S
    textEl.addEventListener('keydown', (e) => {
      if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        saveActive();
      }
    });

    // Init
    refreshList();

    return {
      dispose() {
        if (state.dirty && state.active) saveActive();
      }
    };
  },

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },

  _humanSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }
};

window.registerApp(NotesApp);
