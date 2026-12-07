/**
 * Nexus OS - Browser app
 *
 * Uses Electron's <webview> tag to render real websites INSIDE Nexus OS.
 * <webview> runs embedded pages in a separate, sandboxed process so it
 * bypasses normal iframe CSP / X-Frame-Options restrictions by design -
 * this is Electron's official way to embed third-party web content,
 * not a security workaround.
 *
 * Downloads are intercepted by the main process and saved into the
 * Nexus userData/downloads folder so they stay inside Nexus OS.
 */

const QUICKLINKS = [
  { name: 'Google',    url: 'https://www.google.com',          icon: '🔍' },
  { name: 'Claude',    url: 'https://claude.ai',               icon: '✨' },
  { name: 'GitHub',    url: 'https://github.com',              icon: '🐙' },
  { name: 'YouTube',   url: 'https://www.youtube.com',         icon: '▶️' },
  { name: 'MDN',       url: 'https://developer.mozilla.org',   icon: '📚' },
  { name: 'Wikipedia', url: 'https://www.wikipedia.org',       icon: '📖' },
  { name: 'NPM',       url: 'https://www.npmjs.com',           icon: '📦' },
  { name: 'Node.js',   url: 'https://nodejs.org/en/docs',      icon: '🟩' },
  { name: 'Stack',     url: 'https://stackoverflow.com',       icon: '🧱' },
  { name: 'Hacker News', url: 'https://news.ycombinator.com',  icon: '📰' }
];

const DEFAULT_HOME = 'https://www.google.com';

const BrowserApp = {
  id: 'browser',
  title: 'Browser',
  icon: '🌐',

  factory(container) {
    const state = {
      url: '',
      history: [],
      historyIdx: -1,
      loading: false
    };

    const root = document.createElement('div');
    root.className = 'browser-app';
    root.innerHTML = `
      <div class="browser-toolbar">
        <button data-action="back" title="Back" disabled>←</button>
        <button data-action="forward" title="Forward" disabled>→</button>
        <button data-action="reload" title="Reload">⟳</button>
        <button data-action="home" title="Home (Google)">🏠</button>
        <input class="browser-url" placeholder="Search Google or enter address..." spellcheck="false" />
        <button data-action="go" title="Go">GO</button>
        <button data-action="external" title="Open in system browser">↗</button>
        <div class="browser-progress" id="browser-progress">
          <div class="browser-progress-bar"></div>
        </div>
      </div>
      <div class="browser-quicklinks" id="browser-quicklinks">
        ${QUICKLINKS.map((q) => `
          <div class="browser-quicklink" data-url="${q.url}">
            <span class="browser-quicklink-icon">${q.icon}</span>
            <span>${q.name}</span>
          </div>
        `).join('')}
      </div>
      <div class="browser-viewport" id="browser-viewport"></div>
      <div class="browser-status" id="browser-status">Ready &middot; Home: Google</div>
    `;
    container.appendChild(root);

    const urlInput    = root.querySelector('.browser-url');
    const viewport    = root.querySelector('#browser-viewport');
    const quicklinksEl = root.querySelector('#browser-quicklinks');
    const statusEl    = root.querySelector('#browser-status');
    const progressEl  = root.querySelector('#browser-progress');
    const progressBar = root.querySelector('.browser-progress-bar');
    const backBtn     = root.querySelector('[data-action="back"]');
    const fwdBtn      = root.querySelector('[data-action="forward"]');

    let currentWebview = null;

    const setStatus  = (text) => { statusEl.textContent = text; };
    const setProgress = (pct) => {
      if (pct < 0) progressEl.classList.remove('active');
      else { progressEl.classList.add('active'); progressBar.style.width = Math.max(0, Math.min(100, pct)) + '%'; }
    };

    const normalizeUrl = (raw) => {
      let s = (raw || '').trim();
      if (!s) return null;
      if (/^https?:\/\//i.test(s)) return s;
      if (/^[\w-]+(\.[\w-]+)+/.test(s) && !/\s/.test(s)) return 'https://' + s;
      // Search query -> Google
      return 'https://www.google.com/search?q=' + encodeURIComponent(s);
    };

    const showWelcome = () => {
      if (currentWebview) {
        try { currentWebview.remove(); } catch {}
        currentWebview = null;
      }
      viewport.innerHTML = `
        <div class="browser-welcome">
          <div class="browser-welcome-logo">NEXUS</div>
          <div class="browser-welcome-sub">WEB BROWSER</div>
          <div class="browser-welcome-hint">Pick a quicklink above, or type a URL.</div>
          <div class="browser-welcome-tip">Downloads are saved inside Nexus OS.</div>
        </div>
      `;
      urlInput.value = '';
      setStatus('Ready · Home: Google');
    };

    const attachWebview = (url) => {
      if (currentWebview) {
        try { currentWebview.remove(); } catch {}
        currentWebview = null;
      }
      viewport.innerHTML = '';

      const webview = document.createElement('webview');
      webview.setAttribute('src', url);
      webview.setAttribute('autosize', 'on');
      webview.setAttribute('allowpopups', '');
      // Allow downloads + autoplay so YouTube and similar work.
      webview.setAttribute('webpreferences', 'allowRunningInsecureContent=no');
      webview.style.width = '100%';
      webview.style.height = '100%';
      webview.style.border = '0';
      webview.style.background = '#fff';

      webview.addEventListener('did-start-loading', () => {
        state.loading = true;
        setProgress(20);
        setStatus('Loading ' + url + '...');
      });
      webview.addEventListener('did-stop-loading', () => {
        state.loading = false;
        setProgress(100);
        setTimeout(() => setProgress(-1), 300);
        const finalUrl = webview.getURL ? webview.getURL() : url;
        setStatus(finalUrl);
        urlInput.value = finalUrl;
        state.url = finalUrl;
        if (window.nexusBrowser?.notifyLoaded) {
          window.nexusBrowser.notifyLoaded(finalUrl, webview.getTitle ? webview.getTitle() : '');
        }
      });
      webview.addEventListener('page-title-updated', (e) => {
        setStatus(e.title + ' \u2014 ' + (webview.getURL ? webview.getURL() : ''));
        if (window.nexusBrowser?.notifyLoaded) {
          window.nexusBrowser.notifyLoaded(webview.getURL(), e.title);
        }
      });
      webview.addEventListener('did-fail-load', (e) => {
        state.loading = false;
        setProgress(-1);
        const code = e && e.errorCode;
        const desc = e && e.errorDescription;
        setStatus('Failed (' + code + ' ' + (desc || '') + ')');
      });
      webview.addEventListener('new-window', (e) => {
        // Open external link targets in the user's real browser.
        e.preventDefault();
        window.nexus.window.openExternal(e.url);
      });
      webview.addEventListener('will-navigate', (e) => {
        if (state.history[state.historyIdx] !== e.url) {
          state.history = state.history.slice(0, state.historyIdx + 1);
          state.history.push(e.url);
          state.historyIdx = state.history.length - 1;
          updateNavButtons();
        }
      });
      // Intercept downloads - main process catches them, but the renderer
      // also shows a friendly "downloading..." status.
      webview.addEventListener('will-download', (e) => {
        const filename = (e && e.downloadItem && e.downloadItem.getFilename) ? e.downloadItem.getFilename() : 'download';
        setStatus('Downloading ' + filename + '...');
        window.nexusNotify?.show('Browser', 'Downloading: ' + filename);
      });

      viewport.appendChild(webview);
      currentWebview = webview;
    };

    const updateNavButtons = () => {
      backBtn.disabled = state.historyIdx <= 0;
      fwdBtn.disabled = state.historyIdx >= state.history.length - 1;
    };

    const navigate = (rawUrl) => {
      const url = normalizeUrl(rawUrl);
      if (!url) return;
      attachWebview(url);
    };

    // Quicklinks
    quicklinksEl.querySelectorAll('.browser-quicklink').forEach((el) => {
      el.addEventListener('click', () => navigate(el.dataset.url));
    });

    // Toolbar
    root.querySelector('[data-action="go"]').addEventListener('click', () => navigate(urlInput.value));
    root.querySelector('[data-action="reload"]').addEventListener('click', () => {
      if (currentWebview && currentWebview.reload) currentWebview.reload();
    });
    root.querySelector('[data-action="home"]').addEventListener('click', () => {
      navigate(DEFAULT_HOME);
    });
    root.querySelector('[data-action="back"]').addEventListener('click', () => {
      if (state.historyIdx > 0) {
        state.historyIdx--;
        attachWebview(state.history[state.historyIdx]);
        updateNavButtons();
      }
    });
    root.querySelector('[data-action="forward"]').addEventListener('click', () => {
      if (state.historyIdx < state.history.length - 1) {
        state.historyIdx++;
        attachWebview(state.history[state.historyIdx]);
        updateNavButtons();
      }
    });
    root.querySelector('[data-action="external"]').addEventListener('click', async () => {
      const url = state.url || urlInput.value;
      if (!url) { window.nexusNotify?.show('Browser', 'No URL to open.'); return; }
      const res = await window.nexus.window.openExternal(url);
      if (!res.ok) window.nexusNotify?.show('Browser', 'Open failed: ' + res.error);
    });

    urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') navigate(urlInput.value);
    });

    showWelcome();

    // Expose a helper so the main process can tell us about downloads
    window.nexusBrowser = window.nexusBrowser || {};
    window.nexusBrowser.notifyLoaded = window.nexusBrowser.notifyLoaded || ((url, title) => {
      // No-op unless a host app (Downloads) wants to listen.
    });

    return {
      dispose() {
        if (currentWebview) {
          try { currentWebview.remove(); } catch {}
        }
      }
    };
  }
};

window.registerApp(BrowserApp);
