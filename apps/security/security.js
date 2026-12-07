/**
 * Nexus OS - Security Lab placeholder
 */

const SecurityLabApp = {
  id: 'security',
  title: 'Security Lab',
  icon: '🔐',

  factory(container) {
    const root = document.createElement('div');
    root.className = 'placeholder-app';
    root.innerHTML = `
      <div class="icon">🔐</div>
      <h2>SECURITY LAB</h2>
      <p>
        Integration slot for the existing Nexus Security Lab. Drop the lab's
        UI into <code>apps/security/security.js</code> to embed it inside this
        Nexus window, or launch it externally using the button below.
      </p>
      <div class="placeholder-actions">
        <button data-action="open-external">LAUNCH EXTERNAL</button>
        <button data-action="copy-integration">COPY INTEGRATION CODE</button>
      </div>
      <div class="placeholder-info">
        <strong>Integration points</strong><br/>
        <code>apps/security/security.js</code> &mdash; <code>window.registerApp()</code><br/>
        <code>main.js</code> &mdash; <code>external:open</code> handler
      </div>
    `;
    container.appendChild(root);

    root.querySelector('[data-action="open-external"]').addEventListener('click', async () => {
      const res = await window.nexus.external.open('security');
      if (!res.ok) window.nexusNotify?.show('Security Lab', `Launch failed: ${res.error}`);
    });

    root.querySelector('[data-action="copy-integration"]').addEventListener('click', async () => {
      const snippet = `// Add this to apps/security/security.js to embed your real UI:
window.registerApp({
  id: 'security',
  title: 'Security Lab',
  icon: '🔐',
  factory(container) {
    // Mount your existing lab UI into the container.
    return { dispose() {} };
  }
});`;
      try { await navigator.clipboard.writeText(snippet); } catch {}
      window.nexusNotify?.show('Security Lab', 'Integration snippet copied.');
    });

    return { dispose() {} };
  }
};

window.registerApp(SecurityLabApp);
