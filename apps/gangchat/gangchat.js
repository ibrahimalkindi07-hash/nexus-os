/**
 * Nexus OS - Gang Chat placeholder
 *
 * This is an integration slot. When you have the Gang Chat project ready,
 * you can either:
 *   (A) replace this file with a real implementation that reuses the
 *       existing UI inside this window, OR
 *   (B) keep the placeholder and let users launch the existing project
 *       from this window (via the button below).
 */

const GangChatApp = {
  id: 'gangchat',
  title: 'Gang Chat',
  icon: '💬',

  factory(container) {
    const root = document.createElement('div');
    root.className = 'placeholder-app';
    root.innerHTML = `
      <div class="icon">💬</div>
      <h2>GANG CHAT</h2>
      <p>
        This window is an integration slot for the existing Gang Chat project.
        Drop the Gang Chat UI into <code>apps/gangchat/gangchat.js</code> to
        embed it here, or use the button below to launch it externally.
      </p>
      <div class="placeholder-actions">
        <button data-action="open-external">LAUNCH EXTERNAL</button>
        <button data-action="copy-integration">COPY INTEGRATION CODE</button>
      </div>
      <div class="placeholder-info">
        <strong>Integration points</strong><br/>
        <code>apps/gangchat/gangchat.js</code> &mdash; register via <code>window.registerApp()</code><br/>
        <code>main.js</code> &mdash; extend the <code>external:open</code> handler
      </div>
    `;
    container.appendChild(root);

    root.querySelector('[data-action="open-external"]').addEventListener('click', async () => {
      const res = await window.nexus.external.open('gangchat');
      if (!res.ok) window.nexusNotify?.show('Gang Chat', `Launch failed: ${res.error}`);
    });

    root.querySelector('[data-action="copy-integration"]').addEventListener('click', async () => {
      const snippet = `// Add this to apps/gangchat/gangchat.js to embed your real UI:
window.registerApp({
  id: 'gangchat',
  title: 'Gang Chat',
  icon: '💬',
  factory(container) {
    // Mount your existing UI into the container.
    return { dispose() {} };
  }
});`;
      try { await navigator.clipboard.writeText(snippet); } catch {}
      window.nexusNotify?.show('Gang Chat', 'Integration snippet copied.');
    });

    return { dispose() {} };
  }
};

window.registerApp(GangChatApp);
