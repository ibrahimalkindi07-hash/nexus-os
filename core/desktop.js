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
  { id: 'downloads', title: 'Downloads',    icon: '📥' },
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
    // Render one of several cool animated wallpapers into the wallpaper layer.
    // Uses SVG + CSS animations only - no image files, no network calls.
    this.wallpaperEl.className = 'wallpaper';
    switch (kind) {
      case 'cybergrid':  this._renderCyberGrid(); break;
      case 'matrix':     this._renderMatrix(); break;
      case 'horizon':    this._renderHorizon(); break;
      case 'neon-city':  this._renderNeonCity(); break;
      case 'aurora':     this._renderAurora(); break;
      case 'grid':       this.wallpaperEl.classList.add('wallpaper-grid'); break;
      default:           this._renderCyberGrid(); break;
    }
  }

  _renderCyberGrid() {
    this.wallpaperEl.innerHTML = `
      <svg class="wallpaper-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="cgGlow" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#00ff88" stop-opacity="0.25"/>
            <stop offset="60%" stop-color="#003322" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="cgFloor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#00ff88" stop-opacity="0"/>
            <stop offset="100%" stop-color="#00ff88" stop-opacity="0.6"/>
          </linearGradient>
          <pattern id="cgGrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#00ff88" stroke-width="0.5" stroke-opacity="0.25"/>
          </pattern>
          <pattern id="cgGridFine" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#00ff88" stroke-width="0.2" stroke-opacity="0.1"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="#040a07"/>
        <rect width="100%" height="100%" fill="url(#cgGlow)"/>
        <rect width="100%" height="100%" fill="url(#cgGridFine)"/>
        <rect width="100%" height="100%" fill="url(#cgGrid)"/>
        <g class="cgHorizon">
          <ellipse cx="960" cy="1080" rx="2400" ry="600" fill="none" stroke="url(#cgFloor)" stroke-width="2"/>
          <ellipse cx="960" cy="1080" rx="1800" ry="450" fill="none" stroke="#00ff88" stroke-width="1" stroke-opacity="0.4"/>
          <ellipse cx="960" cy="1080" rx="1200" ry="300" fill="none" stroke="#00ff88" stroke-width="1" stroke-opacity="0.5"/>
          <ellipse cx="960" cy="1080" rx="600" ry="150" fill="none" stroke="#00ff88" stroke-width="1.5" stroke-opacity="0.7"/>
          <line x1="0" y1="540" x2="1920" y2="540" stroke="#00ff88" stroke-width="1" stroke-opacity="0.6"/>
        </g>
        <g class="cgStars">
          <circle cx="120" cy="160" r="1.5" fill="#00ff88"/>
          <circle cx="380" cy="80" r="1" fill="#00ff88"/>
          <circle cx="640" cy="220" r="1.5" fill="#00ff88"/>
          <circle cx="980" cy="120" r="1" fill="#00ff88"/>
          <circle cx="1280" cy="200" r="2" fill="#00ff88"/>
          <circle cx="1520" cy="80" r="1" fill="#00ff88"/>
          <circle cx="1760" cy="180" r="1.5" fill="#00ff88"/>
          <circle cx="200" cy="340" r="1" fill="#00ff88"/>
          <circle cx="820" cy="300" r="1" fill="#00ff88"/>
          <circle cx="1400" cy="380" r="1" fill="#00ff88"/>
        </g>
        <g class="cgSun">
          <circle cx="960" cy="540" r="80" fill="none" stroke="#00ff88" stroke-width="2" stroke-opacity="0.8"/>
          <circle cx="960" cy="540" r="120" fill="none" stroke="#00ff88" stroke-width="1" stroke-opacity="0.4"/>
          <line x1="960" y1="380" x2="960" y2="700" stroke="#00ff88" stroke-width="1" stroke-opacity="0.5"/>
        </g>
      </svg>
    `;
  }

  _renderMatrix() {
    this.wallpaperEl.innerHTML = `
      <div class="wp-matrix">
        <div class="wp-matrix-rain" id="wp-matrix-rain"></div>
      </div>
    `;
    this._spawnMatrixRain();
  }

  _spawnMatrixRain() {
    const rain = this.wallpaperEl.querySelector('#wp-matrix-rain');
    if (!rain) return;
    rain.innerHTML = '';
    const cols = Math.max(20, Math.floor(window.innerWidth / 18));
    const chars = '0123456789ABCDEF█▓▒░<>|/\\\\$#@!*+-';
    for (let i = 0; i < cols; i++) {
      const col = document.createElement('div');
      col.className = 'wp-matrix-col';
      col.style.left = (i * 18) + 'px';
      col.style.animationDuration = (5 + Math.random() * 8) + 's';
      col.style.animationDelay = (-Math.random() * 8) + 's';
      col.style.opacity = (0.3 + Math.random() * 0.7).toFixed(2);
      let text = '';
      const len = 25 + Math.floor(Math.random() * 25);
      for (let j = 0; j < len; j++) {
        text += chars[Math.floor(Math.random() * chars.length)];
        if (j < len - 1) text += '\n';
      }
      col.textContent = text;
      rain.appendChild(col);
    }
  }

  _renderHorizon() {
    this.wallpaperEl.innerHTML = `
      <svg class="wallpaper-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="hzSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#001020"/>
            <stop offset="50%" stop-color="#003344"/>
            <stop offset="100%" stop-color="#001a22"/>
          </linearGradient>
          <linearGradient id="hzSun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#00d4ff"/>
            <stop offset="100%" stop-color="#ffb000"/>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#hzSky)"/>
        <g class="hzStars">
          <circle cx="200" cy="100" r="1" fill="#fff"/>
          <circle cx="450" cy="180" r="1.5" fill="#fff"/>
          <circle cx="780" cy="60" r="1" fill="#fff"/>
          <circle cx="1100" cy="140" r="1.5" fill="#fff"/>
          <circle cx="1400" cy="80" r="1" fill="#fff"/>
          <circle cx="1700" cy="200" r="1" fill="#fff"/>
        </g>
        <g class="hzSunGroup">
          <circle cx="960" cy="700" r="180" fill="url(#hzSun)" opacity="0.85"/>
          <rect x="945" y="540" width="30" height="160" fill="#001020" opacity="0.9"/>
          <rect x="945" y="700" width="30" height="200" fill="#001020" opacity="0.9"/>
        </g>
        <g class="hzMountains">
          <polygon points="0,1080 0,750 250,650 450,720 700,580 950,680 1200,620 1450,700 1700,640 1920,720 1920,1080" fill="#000" opacity="0.85"/>
          <polygon points="0,1080 0,820 200,780 400,820 600,770 800,810 1000,780 1200,820 1400,790 1600,820 1920,790 1920,1080" fill="#000" opacity="0.7"/>
        </g>
        <g class="hzGrid">
          <line x1="0" y1="1080" x2="1920" y2="1080" stroke="#00d4ff" stroke-width="1"/>
          <line x1="0" y1="1000" x2="1920" y2="1000" stroke="#00d4ff" stroke-width="0.5" opacity="0.5"/>
          <line x1="0" y1="920" x2="1920" y2="920" stroke="#00d4ff" stroke-width="0.5" opacity="0.4"/>
          <line x1="0" y1="840" x2="1920" y2="840" stroke="#00d4ff" stroke-width="0.5" opacity="0.3"/>
        </g>
      </svg>
    `;
  }

  _renderNeonCity() {
    this.wallpaperEl.innerHTML = `
      <svg class="wallpaper-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="ncSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1a0033"/>
            <stop offset="50%" stop-color="#330055"/>
            <stop offset="100%" stop-color="#000022"/>
          </linearGradient>
          <radialGradient id="ncMoon" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff"/>
            <stop offset="100%" stop-color="#ff66ff" stop-opacity="0.3"/>
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#ncSky)"/>
        <circle cx="1500" cy="200" r="60" fill="url(#ncMoon)" opacity="0.8"/>
        <g class="ncBuildings" fill="#000" stroke="#ff00ff" stroke-width="1">
          <rect x="0" y="700" width="120" height="380"/>
          <rect x="120" y="600" width="160" height="480"/>
          <rect x="280" y="500" width="100" height="580"/>
          <rect x="380" y="650" width="140" height="430"/>
          <rect x="520" y="450" width="180" height="630"/>
          <rect x="700" y="550" width="120" height="530"/>
          <rect x="820" y="400" width="200" height="680"/>
          <rect x="1020" y="600" width="140" height="480"/>
          <rect x="1160" y="500" width="180" height="580"/>
          <rect x="1340" y="650" width="120" height="430"/>
          <rect x="1460" y="450" width="160" height="630"/>
          <rect x="1620" y="580" width="140" height="500"/>
          <rect x="1760" y="700" width="160" height="380"/>
        </g>
        <g class="ncWindows" fill="#ffff66">
          ${this._neonWindows()}
        </g>
        <g class="ncSign" font-family="monospace" font-size="14" fill="#00ffff">
          <text x="40" y="1010">N E X U S _ C I T Y   ░   P O P   8 4 0 1</text>
          <text x="40" y="1040" fill="#ff00ff" font-size="10">▓▓░░ NIGHT MODE ACTIVE ░░▓▓</text>
        </g>
      </svg>
    `;
  }

  _neonWindows() {
    let out = '';
    const buildings = [
      [0,700,120,380],[120,600,160,480],[280,500,100,580],[380,650,140,430],
      [520,450,180,630],[700,550,120,530],[820,400,200,680],[1020,600,140,480],
      [1160,500,180,580],[1340,650,120,430],[1460,450,160,630],[1620,580,140,500],
      [1760,700,160,380]
    ];
    for (const [x,y,w,h] of buildings) {
      for (let yy = y + 20; yy < y + h - 20; yy += 18) {
        for (let xx = x + 8; xx < x + w - 8; xx += 14) {
          if (Math.random() > 0.6) {
            out += `<rect x="${xx}" y="${yy}" width="6" height="8"/>`;
          }
        }
      }
    }
    return out;
  }

  _renderAurora() {
    this.wallpaperEl.innerHTML = `
      <svg class="wallpaper-svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="auSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#020016"/>
            <stop offset="100%" stop-color="#0a0030"/>
          </linearGradient>
          <linearGradient id="auBand1" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#00ff88" stop-opacity="0"/>
            <stop offset="50%" stop-color="#00ff88" stop-opacity="0.6"/>
            <stop offset="100%" stop-color="#00ff88" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="auBand2" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ff00ff" stop-opacity="0"/>
            <stop offset="50%" stop-color="#ff00ff" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#ff00ff" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="auBand3" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#00d4ff" stop-opacity="0"/>
            <stop offset="50%" stop-color="#00d4ff" stop-opacity="0.4"/>
            <stop offset="100%" stop-color="#00d4ff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#auSky)"/>
        <g class="auStars">
          ${Array.from({length:60}, () => {
            const x = Math.random()*1920, y = Math.random()*700, r = Math.random()*1.5;
            return `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.3+Math.random()*0.7).toFixed(2)}"/>`;
          }).join('')}
        </g>
        <g class="auAurora">
          <path d="M 0 400 Q 480 200 960 380 T 1920 360 L 1920 600 Q 1440 480 960 580 T 0 580 Z"
                fill="url(#auBand1)" class="au-wave1"/>
          <path d="M 0 500 Q 480 350 960 480 T 1920 460 L 1920 700 Q 1440 580 960 680 T 0 680 Z"
                fill="url(#auBand2)" class="au-wave2"/>
          <path d="M 0 350 Q 480 200 960 320 T 1920 300 L 1920 500 Q 1440 380 960 480 T 0 480 Z"
                fill="url(#auBand3)" class="au-wave3"/>
        </g>
        <g class="auMountains">
          <polygon points="0,1080 0,820 250,720 450,800 700,650 950,750 1200,680 1450,770 1700,700 1920,780 1920,1080"
                   fill="#000" opacity="0.9"/>
          <polygon points="0,1080 0,920 200,880 400,920 600,860 800,910 1000,870 1200,920 1400,890 1600,920 1920,890 1920,1080"
                   fill="#000" opacity="0.95"/>
        </g>
      </svg>
    `;
  }

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
}

window.nexusDesktop = new DesktopLayer();
