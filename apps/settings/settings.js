/**
 * Nexus OS - Settings app
 */

const THEMES = [
  { id: 'terminal-green', label: 'Terminal Green', preview: 'linear-gradient(135deg, #050a07 0%, #00ff88 100%)' },
  { id: 'blue-cyber',     label: 'Blue Cyber',     preview: 'linear-gradient(135deg, #050a07 0%, #00d4ff 100%)' },
  { id: 'minimal-dark',   label: 'Minimal Dark',   preview: 'linear-gradient(135deg, #1a1a1a 0%, #aaaaaa 100%)' },
  { id: 'dark',           label: 'Pure Dark',      preview: 'linear-gradient(135deg, #0a0a0a 0%, #ffffff 100%)' }
];

const WALLPAPERS = [
  { id: 'cybergrid', label: 'Cyber Grid',     desc: 'Animated retro sun + spinning horizon' },
  { id: 'matrix',    label: 'Matrix Rain',    desc: 'Falling green code' },
  { id: 'horizon',   label: 'Synthwave',      desc: 'Sun, mountains, retro grid' },
  { id: 'neon-city', label: 'Neon City',      desc: 'Cyberpunk skyline at night' },
  { id: 'aurora',    label: 'Aurora',         desc: 'Northern lights over peaks' },
  { id: 'grid',      label: 'Minimal Grid',   desc: 'Simple green grid' }
];

const SettingsApp = {
  id: 'settings',
  title: 'Settings',
  icon: '⚙',

  factory(container) {
    const root = document.createElement('div');
    root.className = 'settings-app';
    root.innerHTML = `
      <div class="settings-sidebar">
        <div class="settings-sidebar-item active" data-section="appearance">Appearance</div>
        <div class="settings-sidebar-item" data-section="system">System</div>
        <div class="settings-sidebar-item" data-section="browser">Browser</div>
        <div class="settings-sidebar-item" data-section="security">Security</div>
        <div class="settings-sidebar-item" data-section="applications">Applications</div>
      </div>
      <div class="settings-main">
        <div class="settings-content" id="settings-content"></div>
      </div>
    `;
    container.appendChild(root);

    const contentEl = root.querySelector('#settings-content');
    let section = 'appearance';

    const setSection = (id) => {
      section = id;
      root.querySelectorAll('.settings-sidebar-item').forEach((el) => {
        el.classList.toggle('active', el.dataset.section === id);
      });
      render();
    };

    root.querySelectorAll('.settings-sidebar-item').forEach((el) => {
      el.addEventListener('click', () => setSection(el.dataset.section));
    });

    const setStatus = (text, kind = '') => {
      const el = root.querySelector('.settings-status');
      if (!el) return;
      el.textContent = text;
      el.className = 'settings-status ' + kind;
      setTimeout(() => {
        if (el.textContent === text) {
          el.textContent = '';
          el.className = 'settings-status';
        }
      }, 4000);
    };

    const render = async () => {
      const s = await window.nexus.settings.get();
      let html = '';

      if (section === 'appearance') {
        html += `<h2>APPEARANCE</h2>`;
        html += `<div class="settings-row"><span class="settings-row-label">Theme</span>
          <div class="settings-theme-grid">
            ${THEMES.map((t) => `
              <div class="settings-theme-card ${s.theme === t.id ? 'active' : ''}" data-theme="${t.id}">
                <div class="settings-theme-card-preview" style="background:${t.preview}"></div>
                ${t.label}
              </div>
            `).join('')}
          </div>
        </div>`;
        html += `<div class="settings-row">
          <span class="settings-row-label">Accent color</span>
          <div class="settings-row-control">
            <input type="color" id="settings-accent" value="${s.accent || '#00ff88'}" />
            <span id="settings-accent-preview" style="display:inline-block;width:18px;height:18px;border:1px solid var(--nexus-border);background:${s.accent || '#00ff88'}"></span>
          </div>
        </div>`;
        html += `<div class="settings-row">
          <span class="settings-row-label">Font size</span>
          <div class="settings-row-control">
            <input type="number" id="settings-fontsize" min="10" max="22" value="${s.fontSize || 14}" />
            <span>px</span>
          </div>
        </div>`;
        html += `<div class="settings-row">
          <span class="settings-row-label">Wallpaper</span>
          <div class="settings-row-control">
            <select id="settings-wallpaper">
              ${WALLPAPERS.map((w) => `<option value="${w.id}" ${s.wallpaper === w.id ? 'selected' : ''}>${w.label}</option>`).join('')}
            </select>
          </div>
        </div>`;
        html += `<div class="settings-wallpaper-info" style="font-size:11px;color:var(--nexus-fg);opacity:0.6;margin-top:-6px;padding-bottom:8px;">
          ${(WALLPAPERS.find(w => w.id === s.wallpaper) || WALLPAPERS[0]).desc}
        </div>`;
        html += `<div class="settings-status"></div>`;
        html += `<div style="margin-top:24px;"><button id="settings-apply-appearance">Apply</button></div>`;
      }

      if (section === 'system') {
        const info = await window.nexus.system.info();
        html += `<h2>SYSTEM</h2>`;
        html += systemRow('Nexus OS version', info.nexusVersion);
        html += systemRow('Node.js', info.nodeVersion);
        html += systemRow('Electron', info.electronVersion);
        html += systemRow('Chromium', info.chromeVersion);
        html += systemRow('Platform', info.platform);
        html += systemRow('Architecture', info.arch);
        html += systemRow('Windows release', info.release);
        html += systemRow('Hostname', info.hostname);
        html += systemRow('User data', info.nexusPath);
      }

      if (section === 'browser') {
        html += `<h2>BROWSER</h2>`;
        html += `<p style="color:var(--nexus-fg);opacity:0.7;font-size:12px;margin-bottom:16px;">
          Nexus Browser launches pages in your default system browser. Embedded
          iframes are intentionally not used because most sites block them
          (CSP / X-Frame-Options).
        </p>`;
        html += systemRow('Default launch strategy', 'shell.openExternal');
        html += systemRow('Quicklinks', 'Google, Claude, GitHub, YouTube, MDN, Stack Overflow, Wikipedia, NPM, Node.js, Electron');
      }

      if (section === 'security') {
        const pinStored = await window.nexus.lock.getPin();
        html += `<h2>SECURITY</h2>`;
        html += `<div class="settings-row">
          <span class="settings-row-label">Nexus PIN (local)</span>
          <div class="settings-row-control">
            <input type="password" id="settings-pin" placeholder="Set a PIN (or clear to disable)" value="${pinStored ? '••••••' : ''}" />
            <button id="settings-pin-clear">Clear</button>
          </div>
        </div>`;
        html += `<p style="color:var(--nexus-fg);opacity:0.6;font-size:11px;margin-top:8px;">
          This only locks the Nexus UI. It does not replace your Windows login.
        </p>`;
        html += `<div class="settings-status"></div>`;
        html += `<div style="margin-top:16px;"><button id="settings-pin-save">Save PIN</button></div>`;
      }

      if (section === 'applications') {
        html += `<h2>APPLICATIONS</h2>`;
        const apps = window.nexusStartMenu
          ? document.querySelectorAll('.start-menu-app') // not actually accessible; list manually
          : [];
        const list = [
          ['Files', 'Local file browser (read/write outside system roots)'],
          ['Terminal', 'Allow-listed local commands'],
          ['Code Editor', 'Tabs, syntax highlight, copy-to-Claude workflow'],
          ['Browser', 'Launcher that opens URLs in your default browser'],
          ['Notes', 'Local notes with auto-save'],
          ['Settings', 'This panel'],
          ['System Info', 'CPU, RAM, network, versions'],
          ['Security Lab', 'Placeholder - opens external app slot'],
          ['Gang Chat', 'Placeholder - opens external app slot'],
          ['Whiteboard', 'Placeholder - opens external app slot']
        ];
        for (const [name, desc] of list) {
          html += `<div class="settings-row">
            <span class="settings-row-label"><strong>${name}</strong><br/><span style="opacity:0.6;font-size:11px;">${desc}</span></span>
          </div>`;
        }
      }

      contentEl.innerHTML = html;
      bindSection();
    };

    function systemRow(label, value) {
      return `<div class="settings-row">
        <span class="settings-row-label">${label}</span>
        <span class="settings-row-control" style="color:var(--nexus-fg);">${value}</span>
      </div>`;
    }

    function bindSection() {
      if (section === 'appearance') {
        root.querySelectorAll('.settings-theme-card').forEach((el) => {
          el.addEventListener('click', () => {
            root.querySelectorAll('.settings-theme-card').forEach((c) => c.classList.remove('active'));
            el.classList.add('active');
          });
        });
        const accentEl = root.querySelector('#settings-accent');
        const previewEl = root.querySelector('#settings-accent-preview');
        if (accentEl && previewEl) {
          accentEl.addEventListener('input', () => {
            previewEl.style.background = accentEl.value;
          });
        }
        const applyBtn = root.querySelector('#settings-apply-appearance');
        if (applyBtn) {
          applyBtn.addEventListener('click', async () => {
            const theme = root.querySelector('.settings-theme-card.active')?.dataset.theme || 'terminal-green';
            const accent = root.querySelector('#settings-accent').value;
            const fontSize = parseInt(root.querySelector('#settings-fontsize').value, 10) || 14;
            const wallpaper = root.querySelector('#settings-wallpaper').value;
            await window.nexus.settings.set({ theme, accent, fontSize, wallpaper });
            // Apply live
            document.body.classList.remove('theme-terminal-green', 'theme-blue-cyber', 'theme-minimal-dark', 'theme-dark');
            document.body.classList.add('theme-' + theme);
            document.documentElement.style.setProperty('--accent', accent);
            document.documentElement.style.setProperty('--font-base', fontSize + 'px');
            window.nexusDesktop?.setWallpaper(wallpaper);
            setStatus('Appearance applied.', 'ok');
          });
        }
      }
      if (section === 'security') {
        const saveBtn = root.querySelector('#settings-pin-save');
        const clearBtn = root.querySelector('#settings-pin-clear');
        const pinInput = root.querySelector('#settings-pin');
        if (saveBtn) {
          saveBtn.addEventListener('click', async () => {
            const pin = pinInput.value;
            if (pin === '••••••') {
              setStatus('PIN unchanged.', '');
              return;
            }
            if (!pin || pin.length < 4) {
              setStatus('PIN must be at least 4 characters.', 'err');
              return;
            }
            await window.nexus.lock.setPin(pin);
            setStatus('PIN saved.', 'ok');
            pinInput.value = '••••••';
          });
        }
        if (clearBtn) {
          clearBtn.addEventListener('click', async () => {
            await window.nexus.lock.setPin('');
            pinInput.value = '';
            setStatus('PIN cleared.', 'ok');
          });
        }
      }
    }

    render();

    return { dispose() {} };
  }
};

window.registerApp(SettingsApp);
