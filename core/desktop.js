/**
 * Nexus OS - Desktop layer
 *
 * Renders desktop icons, taskbar clock, network indicator.
 */

const DESKTOP_ICONS = [
  { id: 'files',     title: 'Files',        icon: '📁' },
  { id: 'terminal',  title: 'Terminal',     icon: '💻' },
  { id: 'notes',     title: 'Notes',        icon: '📝' },
  { id: 'editor',    title: 'Code Editor',  icon: '📝' },
  { id: 'browser',   title: 'Browser',      icon: '🌐' },
  { id: 'security',  title: 'Security Lab', icon: '🔐' },
  { id: 'gangchat',  title: 'Gang Chat',    icon: '💬' },
  { id: 'whiteboard',title: 'Whiteboard',   icon: '🎨' },
  { id: 'settings',  title: 'Settings',     icon: '⚙' },
  { id: 'system',    title: 'System Info',  icon: '📊' }
];

class DesktopLayer {
  constructor() {
    this.iconsEl = document.getElementById('desktop-icons');
    this.clockEl = document.getElementById('tray-clock');
    this.networkTextEl = document.getElementById('tray-network-text');
    this.wallpaperEl = document.getElementById('wallpaper');

    this.renderIcons();
    this.startClock();
    this.refreshNetwork();
  }

  renderIcons() {
    this.iconsEl.innerHTML = '';
    for (const ic of DESKTOP_ICONS) {
      const el = document.createElement('div');
      el.className = 'desktop-icon';
      el.dataset.appId = ic.id;
      el.innerHTML = `
        <div class="desktop-icon-emoji">${ic.icon}</div>
        <div class="desktop-icon-label">${this._escape(ic.title)}</div>
      `;

      let clickCount = 0;
      let clickTimer = null;
      el.addEventListener('click', () => {
        clickCount++;
        if (clickCount === 1) {
          clickTimer = setTimeout(() => { clickCount = 0; }, 350);
        } else if (clickCount === 2) {
          clearTimeout(clickTimer);
          clickCount = 0;
          window.nexusOs?.openApp(ic.id);
        }
      });

      this.iconsEl.appendChild(el);
    }

    // Clear selection when clicking empty space
    this.iconsEl.addEventListener('click', (e) => {
      if (e.target === this.iconsEl) {
        document.querySelectorAll('.desktop-icon.selected').forEach((n) => n.classList.remove('selected'));
      }
    });
  }

  startClock() {
    const tick = () => {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const ss = String(d.getSeconds()).padStart(2, '0');
      this.clockEl.textContent = `${hh}:${mm}:${ss}`;
    };
    tick();
    setInterval(tick, 1000);
  }

  async refreshNetwork() {
    try {
      const info = await window.nexus.system.info();
      this.networkTextEl.textContent = info.primaryIp !== 'N/A' ? info.primaryIp : 'Offline';
    } catch {
      this.networkTextEl.textContent = '—';
    }
  }

  setWallpaper(kind) {
    // kind: 'default', 'grid', ...
    this.wallpaperEl.className = 'wallpaper';
    if (kind === 'grid') this.wallpaperEl.classList.add('wallpaper-grid');
  }

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
}

window.nexusDesktop = new DesktopLayer();
