/**
 * Nexus OS - Whiteboard placeholder
 *
 * The LAN whiteboard is a self-contained project. Drop it into this slot
 * when ready.
 */

const WhiteboardApp = {
  id: 'whiteboard',
  title: 'Whiteboard',
  icon: '🎨',

  factory(container) {
    const root = document.createElement('div');
    root.className = 'placeholder-app';
    root.innerHTML = `
      <div class="icon">🎨</div>
      <h2>WHITEBOARD</h2>
      <p>
        Integration slot for the Nexus LAN Whiteboard. Drop the whiteboard UI
        into <code>apps/whiteboard/whiteboard.js</code> to embed it inside this
        window, or launch it externally.
      </p>
      <div class="placeholder-actions">
        <button data-action="open-external">LAUNCH EXTERNAL</button>
        <button data-action="copy-integration">COPY INTEGRATION CODE</button>
      </div>
      <div class="placeholder-info">
        <strong>Integration points</strong><br/>
        <code>apps/whiteboard/whiteboard.js</code> &mdash; <code>window.registerApp()</code><br/>
        <code>main.js</code> &mdash; <code>external:open</code> handler
      </div>
    `;
    container.appendChild(root);

    root.querySelector('[data-action="open-external"]').addEventListener('click', async () => {
      const res = await window.nexus.external.open('whiteboard');
      if (!res.ok) window.nexusNotify?.show('Whiteboard', `Launch failed: ${res.error}`);
    });

    root.querySelector('[data-action="copy-integration"]').addEventListener('click', async () => {
      const snippet = `// Add this to apps/whiteboard/whiteboard.js to embed your real UI:
window.registerApp({
  id: 'whiteboard',
  title: 'Whiteboard',
  icon: '🎨',
  factory(container) {
    // Mount your existing whiteboard into the container.
    return { dispose() {} };
  }
});`;
      try { await navigator.clipboard.writeText(snippet); } catch {}
      window.nexusNotify?.show('Whiteboard', 'Integration snippet copied.');
    });

    return { dispose() {} };
  }
};

window.registerApp(WhiteboardApp);
