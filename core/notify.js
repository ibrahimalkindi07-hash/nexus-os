/**
 * Nexus OS - Notification system
 *
 * In-app toast notifications (independent of OS notifications, so they
 * always render inside the Nexus desktop).
 */

class NotificationCenter {
  constructor() {
    this.layer = document.getElementById('notifications-layer');
  }

  show(title, body, opts = {}) {
    const el = document.createElement('div');
    el.className = 'notification';
    el.innerHTML = `
      <div class="notification-title">${this._escape(title || 'NEXUS')}</div>
      <div class="notification-body">${this._escape(body || '')}</div>
    `;
    this.layer.appendChild(el);

    // Also fire the OS-level notification (if main process is willing).
    if (window.nexus?.notify?.show) {
      window.nexus.notify.show(title, body).catch(() => {});
    }

    const lifetime = opts.duration || 4000;
    setTimeout(() => {
      el.classList.add('fading');
      setTimeout(() => el.remove(), 300);
    }, lifetime);
  }

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
}

window.nexusNotify = new NotificationCenter();
