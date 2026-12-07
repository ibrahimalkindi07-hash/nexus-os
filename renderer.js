/**
 * Nexus OS - Renderer entry point
 *
 * Wires the desktop together after boot. Apps register themselves onto
 * `window.nexusApps`, and this file handles:
 *   - Lock screen flow
 *   - App launch routing
 *   - Applying settings (theme, wallpaper, font size)
 *   - Lock / unlock cycle
 */

// All registered apps. Each must export { id, title, icon, factory }.
const APPS = {};

// Apps register themselves onto this map via window.registerApp().
function registerApp(app) {
  APPS[app.id] = app;
}
window.registerApp = registerApp;

// ----------------------------------------------------------------------
// Lock screen flow
// ----------------------------------------------------------------------

async function initLock() {
  const lockEl = document.getElementById('lock-screen');
  const pinInput = document.getElementById('lock-pin');
  const unlockBtn = document.getElementById('lock-unlock');
  const hint = document.getElementById('lock-hint');

  pinInput.focus();

  const tryUnlock = async () => {
    const pin = pinInput.value;
    const stored = await window.nexus.lock.getPin();
    hint.textContent = '';
    if (!stored) {
      // No PIN configured -> always unlock.
      unlock();
      return;
    }
    if (pin === stored) {
      unlock();
      return;
    }
    hint.textContent = 'Incorrect PIN.';
  };

  unlockBtn.addEventListener('click', tryUnlock);
  pinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tryUnlock();
  });

  function unlock() {
    lockEl.style.transition = 'opacity 0.4s ease';
    lockEl.style.opacity = '0';
    setTimeout(() => {
      lockEl.classList.add('hidden');
      lockEl.style.opacity = '';
      document.getElementById('desktop').classList.remove('hidden');
      window.nexusNotify?.show('NEXUS OS', 'Welcome back.');
      window.nexusOs?.onUnlocked?.();
    }, 400);
  }

  window.lockNexus = function () {
    // Called from start menu "Lock" or shortcut.
    lockEl.classList.remove('hidden');
    document.getElementById('desktop').classList.add('hidden');
    pinInput.value = '';
    setTimeout(() => pinInput.focus(), 100);
  };
}

// ----------------------------------------------------------------------
// Settings -> apply theme / wallpaper / font size
// ----------------------------------------------------------------------

async function applySettings() {
  try {
    const s = await window.nexus.settings.get();
    document.body.classList.remove('theme-terminal-green', 'theme-blue-cyber', 'theme-minimal-dark', 'theme-dark');
    const themeClass = `theme-${s.theme || 'terminal-green'}`;
    document.body.classList.add(themeClass);

    if (s.accent) {
      document.documentElement.style.setProperty('--accent', s.accent);
    }
    if (s.fontSize) {
      document.documentElement.style.setProperty('--font-base', s.fontSize + 'px');
    }

    window.nexusDesktop?.setWallpaper(s.wallpaper || 'default');
  } catch (err) {
    console.error('applySettings failed', err);
  }
}

// ----------------------------------------------------------------------
// nexusOs central controller
// ----------------------------------------------------------------------

const nexusOs = {
  openApp(id) {
    const app = APPS[id];
    if (!app) {
      window.nexusNotify?.show('NEXUS', `App not found: ${id}`);
      return;
    }
    window.nexusWm.open(app);
  },

  lock() {
    window.lockNexus?.();
  },

  onUnlocked() {
    // First-time hint
    setTimeout(() => {
      window.nexusNotify?.show('Tip', 'Click the [NEXUS] button to open the application menu.');
    }, 600);
  },

  quit() {
    window.nexus.window.close();
  }
};
window.nexusOs = nexusOs;

// ----------------------------------------------------------------------
// Boot
// ----------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  // Wait a tick so all module scripts run first
  setTimeout(async () => {
    await applySettings();
    await initLock();
    await window.runBoot();
  }, 50);
});
