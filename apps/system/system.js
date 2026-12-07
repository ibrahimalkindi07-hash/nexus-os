/**
 * Nexus OS - System Info app
 */

const SystemApp = {
  id: 'system',
  title: 'System Info',
  icon: '📊',

  factory(container) {
    const root = document.createElement('div');
    root.className = 'system-app';
    root.innerHTML = `
      <h2>SYSTEM INFORMATION</h2>
      <div class="system-section">
        <h3>CPU</h3>
        <div class="system-grid" id="sys-cpu"></div>
      </div>
      <div class="system-section">
        <h3>MEMORY</h3>
        <div class="system-grid" id="sys-memory"></div>
      </div>
      <div class="system-section">
        <h3>NETWORK</h3>
        <div class="system-grid" id="sys-network"></div>
      </div>
      <div class="system-section">
        <h3>SOFTWARE</h3>
        <div class="system-grid" id="sys-software"></div>
      </div>
      <div class="system-section">
        <h3>USER & PATHS</h3>
        <div class="system-grid" id="sys-user"></div>
      </div>
      <div style="margin-top:16px;font-size:11px;color:var(--nexus-fg);opacity:0.5;" id="sys-refresh-status"></div>
    `;
    container.appendChild(root);

    const cpuEl = root.querySelector('#sys-cpu');
    const memEl = root.querySelector('#sys-memory');
    const netEl = root.querySelector('#sys-network');
    const swEl = root.querySelector('#sys-software');
    const userEl = root.querySelector('#sys-user');
    const refreshStatus = root.querySelector('#sys-refresh-status');

    function card(label, value, extra = '') {
      return `<div class="system-card">
        <div class="system-card-label">${label}</div>
        <div class="system-card-value">${value}</div>
        ${extra}
      </div>`;
    }

    function bar(pct) {
      return `<div class="system-bar"><div class="system-bar-fill" style="width:${Math.min(100, Math.max(0, pct))}%"></div></div>`;
    }

    function humanBytes(n) {
      if (!n && n !== 0) return '—';
      const units = ['B', 'KB', 'MB', 'GB', 'TB'];
      let i = 0;
      while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
      return n.toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
    }

    async function refresh() {
      const info = await window.nexus.system.info();
      cpuEl.innerHTML = card('Model', info.cpuModel)
        + card('Cores', String(info.cpuCores))
        + card('Speed', info.cpuSpeed ? info.cpuSpeed + ' MHz' : '—');
      memEl.innerHTML = card('Total', humanBytes(info.totalMemory))
        + card('Free', humanBytes(info.freeMemory))
        + card('Used', humanBytes(info.totalMemory - info.freeMemory),
            bar(info.memoryUsagePercent));
      netEl.innerHTML = card('Hostname', info.hostname)
        + card('Primary IP', info.primaryIp)
        + card('Platform', info.platform + ' / ' + info.arch);
      swEl.innerHTML = card('Nexus OS', 'v' + info.nexusVersion)
        + card('Electron', 'v' + info.electronVersion)
        + card('Node.js', 'v' + info.nodeVersion)
        + card('Chromium', 'v' + info.chromeVersion)
        + card('Windows', info.release);
      userEl.innerHTML = card('User', info.username)
        + card('Computer', info.hostname)
        + card('UserData', info.nexusPath);
      refreshStatus.textContent = `Last refresh: ${new Date().toLocaleTimeString()}`;
    }

    refresh();
    const timer = setInterval(refresh, 5000);

    return {
      dispose() {
        clearInterval(timer);
      }
    };
  }
};

window.registerApp(SystemApp);
