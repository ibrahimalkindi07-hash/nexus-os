/**
 * Nexus OS - Start Menu
 */

const START_MENU_APPS = [
  { id: 'files',     title: 'Files',         icon: '📁', keywords: 'file manager folder directory' },
  { id: 'terminal',  title: 'Terminal',      icon: '💻', keywords: 'cli shell command prompt' },
  { id: 'editor',    title: 'Code Editor',   icon: '📝', keywords: 'code ide monaco python html javascript' },
  { id: 'browser',   title: 'Browser',       icon: '🌐', keywords: 'web internet google claude github' },
  { id: 'downloads', title: 'Downloads',     icon: '📥', keywords: 'downloads saved files' },
  { id: 'notes',     title: 'Notes',         icon: '📝', keywords: 'note memo markdown' },
  { id: 'security',  title: 'Security Lab',  icon: '🔐', keywords: 'security lab pentest' },
  { id: 'gangchat',  title: 'Gang Chat',     icon: '💬', keywords: 'chat gang messaging' },
  { id: 'whiteboard',title: 'Whiteboard',    icon: '🎨', keywords: 'whiteboard draw canvas' },
  { id: 'settings',  title: 'Settings',      icon: '⚙',  keywords: 'settings preferences theme' },
  { id: 'system',    title: 'System Info',   icon: '📊', keywords: 'system info cpu memory storage' }
];

class StartMenu {
  constructor() {
    this.menuEl = document.getElementById('start-menu');
    this.appsEl = document.getElementById('start-menu-apps');
    this.searchEl = document.getElementById('start-menu-search');
    this.button = document.getElementById('start-button');

    this._bind();
    this.render('');
  }

  _bind() {
    this.button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    document.addEventListener('click', (e) => {
      if (!this.menuEl.contains(e.target) && !this.button.contains(e.target)) {
        this.hide();
      }
    });

    this.searchEl.addEventListener('input', (e) => {
      this.render(e.target.value);
    });

    this.searchEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = this.appsEl.querySelector('.start-menu-app');
        if (first) first.click();
      } else if (e.key === 'Escape') {
        this.hide();
      }
    });

    this.menuEl.querySelectorAll('.start-menu-footer-btn').forEach((b) => {
      b.addEventListener('click', () => this._footerAction(b.dataset.action));
    });
  }

  _footerAction(action) {
    this.hide();
    if (action === 'lock') {
      window.nexusOs?.lock();
    } else if (action === 'settings') {
      window.nexusOs?.openApp('settings');
    } else if (action === 'about') {
      window.nexusNotify?.show('NEXUS OS', 'Version 1.0.0\nBuilt with Electron');
    }
  }

  toggle() {
    this.menuEl.classList.toggle('hidden');
    if (!this.menuEl.classList.contains('hidden')) {
      this.searchEl.value = '';
      this.render('');
      setTimeout(() => this.searchEl.focus(), 50);
    }
  }

  show() {
    this.menuEl.classList.remove('hidden');
  }

  hide() {
    this.menuEl.classList.add('hidden');
  }

  render(filter) {
    const f = filter.trim().toLowerCase();
    const items = START_MENU_APPS.filter((a) => {
      if (!f) return true;
      return (a.title + ' ' + a.keywords).toLowerCase().includes(f);
    });

    this.appsEl.innerHTML = '';
    if (items.length === 0) {
      this.appsEl.innerHTML = '<div style="padding:16px;color:var(--nexus-fg);opacity:0.6;font-size:12px;">No applications match that search.</div>';
      return;
    }
    for (const app of items) {
      const el = document.createElement('div');
      el.className = 'start-menu-app';
      el.innerHTML = `<span class="start-menu-app-emoji">${app.icon}</span><span>${this._escape(app.title)}</span>`;
      el.addEventListener('click', () => {
        this.hide();
        window.nexusOs?.openApp(app.id);
      });
      this.appsEl.appendChild(el);
    }
  }

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
}

window.nexusStartMenu = new StartMenu();
