/**
 * Nexus OS - Terminal app
 *
 * A controlled local terminal. All commands run through an allow-list in
 * the main process (no raw shell exposed to the renderer).
 */

const TerminalApp = {
  id: 'terminal',
  title: 'Terminal',
  icon: '💻',

  factory(container) {
    const root = document.createElement('div');
    root.className = 'term-app';
    root.innerHTML = `
      <div class="term-header">NEXUS TERMINAL</div>
      <div class="term-output"></div>
      <div class="term-input-row">
        <span class="term-prompt">C:\\Nexus&gt;</span>
        <input class="term-input" type="text" autocomplete="off" spellcheck="false" />
      </div>
    `;
    container.appendChild(root);

    const output = root.querySelector('.term-output');
    const input = root.querySelector('.term-input');

    const printLine = (text, cls = '') => {
      const lines = String(text).split('\n');
      for (const l of lines) {
        const el = document.createElement('div');
        el.className = 'term-line ' + cls;
        el.textContent = l;
        output.appendChild(el);
      }
      output.scrollTop = output.scrollHeight;
    };

    const banner = [
      'NEXUS TERMINAL  v1.0',
      'Controlled local commands only. Type "help" for the command list.',
      ''
    ].join('\n');
    printLine(banner, 'muted');

    const history = [];
    let historyIdx = -1;

    input.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        const line = input.value;
        input.value = '';
        printLine(`C:\\Nexus> ${line}`, 'prompt');
        if (line.trim()) {
          history.push(line);
          historyIdx = history.length;
        }
        const res = await window.nexus.term.run(line);
        if (res.clear) {
          output.innerHTML = '';
        } else if (res.output) {
          printLine(res.output, res.ok ? '' : 'error');
        }
      } else if (e.key === 'ArrowUp') {
        if (history.length === 0) return;
        historyIdx = Math.max(0, historyIdx - 1);
        input.value = history[historyIdx] || '';
        e.preventDefault();
      } else if (e.key === 'ArrowDown') {
        if (history.length === 0) return;
        historyIdx = Math.min(history.length, historyIdx + 1);
        input.value = history[historyIdx] || '';
        e.preventDefault();
      } else if (e.key === 'l' && e.ctrlKey) {
        output.innerHTML = '';
        e.preventDefault();
      }
    });

    // Focus input on click anywhere in terminal
    root.addEventListener('click', (e) => {
      // Avoid stealing selection when user is selecting text
      const sel = window.getSelection();
      if (sel && sel.toString().length > 0) return;
      if (!input.contains(e.target)) input.focus();
    });

    setTimeout(() => input.focus(), 50);

    return {
      dispose() {}
    };
  }
};

window.registerApp(TerminalApp);
