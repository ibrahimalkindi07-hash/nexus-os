/**
 * Nexus OS - Browser app
 *
 * Embedding arbitrary websites inside Electron is restricted by
 * X-Frame-Options / CSP, and we explicitly do NOT bypass those.
 *
 * Instead this app gives the user a launcher + a URL bar that always
 * delegates to the system browser via the controlled IPC bridge.
 */

const QUICKLINKS = [
  { name: 'Google',    url: 'https://www.google.com',    icon: '🔍' },
  { name: 'Claude',    url: 'https://claude.ai',         icon: '✨' },
  { name: 'GitHub',    url: 'https://github.com',        icon: '🐙' },
  { name: 'YouTube',   url: 'https://www.youtube.com',   icon: '▶️' },
  { name: 'MDN Docs',  url: 'https://developer.mozilla.org', icon: '📚' },
  { name: 'Stack Overflow', url: 'https://stackoverflow.com', icon: '📚' },
  { name: 'Wikipedia', url: 'https://www.wikipedia.org', icon: '📖' },
  { name: 'NPM',       url: 'https://www.npmjs.com',     icon: '📦' },
  { name: 'Node.js',   url: 'https://nodejs.org',        icon: '🟩' },
  { name: 'Electron',  url: 'https://www.electronjs.org', icon: '⚛️' }
];

const BrowserApp = {
  id: 'browser',
  title: 'Browser',
  icon: '🌐',

  factory(container) {
    const state = { url: '' };

    const root = document.createElement('div');
    root.className = 'browser-app';
    root.innerHTML = `
      <div class="browser-toolbar">
        <button data-action="home">🏠</button>
        <input class="browser-url" placeholder="https://..." />
        <button data-action="go">Go</button>
      </div>
      <div class="browser-quicklinks">
        ${QUICKLINKS.map((q) => `
          <div class="browser-quicklink" data-url="${q.url}">
            <span class="browser-quicklink-icon">${q.icon}</span>
            <span>${q.name}</span>
          </div>
        `).join('')}
      </div>
      <div class="browser-main">
        <h3>READY</h3>
        <p>Pick a quicklink above, paste a URL, and click <strong>OPEN IN DEFAULT BROWSER</strong>.</p>
        <button class="browser-open-btn" data-action="open"
                style="padding:10px 20px;background:rgba(0,255,136,0.1);border:1px solid var(--accent);color:var(--accent);letter-spacing:0.2em;">
          OPEN IN DEFAULT BROWSER
        </button>
        <div class="browser-info">
          <div class="browser-info-row"><span>Current URL</span><span id="browser-current-url">—</span></div>
          <div class="browser-info-row"><span>Strategy</span><span>System browser (secure)</span></div>
          <div class="browser-info-row"><span>Why not embedded?</span><span>Most sites block iframes (CSP / X-Frame-Options).</span></div>
        </div>
      </div>
    `;
    container.appendChild(root);

    const urlInput = root.querySelector('.browser-url');
    const currentUrlEl = root.querySelector('#browser-current-url');
    const openBtn = root.querySelector('[data-action="open"]');

    const setUrl = (url) => {
      state.url = url;
      urlInput.value = url;
      currentUrlEl.textContent = url || '—';
    };

    const openExternal = async (url) => {
      if (!url) {
        window.nexusNotify?.show('Browser', 'Enter a URL first.');
        return;
      }
      // Normalize
      let normalized = url.trim();
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = 'https://' + normalized;
      }
      try {
        const u = new URL(normalized);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') {
          window.nexusNotify?.show('Browser', `Unsupported protocol: ${u.protocol}`);
          return;
        }
        setUrl(normalized);
        const res = await window.nexus.window.openExternal(normalized);
        if (!res.ok) {
          window.nexusNotify?.show('Browser', `Open failed: ${res.error}`);
        }
      } catch (err) {
        window.nexusNotify?.show('Browser', `Invalid URL: ${err.message}`);
      }
    };

    // Wire up quicklinks
    root.querySelectorAll('.browser-quicklink').forEach((el) => {
      el.addEventListener('click', () => openExternal(el.dataset.url));
    });

    root.querySelector('[data-action="home"]').addEventListener('click', () => {
      setUrl('');
      urlInput.focus();
    });
    root.querySelector('[data-action="go"]').addEventListener('click', () => openExternal(urlInput.value));
    openBtn.addEventListener('click', () => openExternal(urlInput.value || state.url));

    urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') openExternal(urlInput.value);
    });

    setTimeout(() => urlInput.focus(), 50);

    return { dispose() {} };
  }
};

window.registerApp(BrowserApp);
