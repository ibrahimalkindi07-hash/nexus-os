/**
 * Nexus OS - Code Editor
 *
 * Lightweight custom editor: textarea + syntax-highlight overlay, with tabs,
 * line numbers, undo/redo, search/replace, and the "open Claude / copy code"
 * workflow requested in the spec.
 *
 * No external editor library is bundled in v1 - keeps the project install
 * simple. Syntax highlighting is regex-based per language.
 */

const LANGUAGES = [
  { id: 'plaintext', label: 'Plain Text', exts: [] },
  { id: 'javascript', label: 'JavaScript', exts: ['js', 'mjs', 'cjs'] },
  { id: 'typescript', label: 'TypeScript', exts: ['ts'] },
  { id: 'python',     label: 'Python',     exts: ['py'] },
  { id: 'html',       label: 'HTML',       exts: ['html', 'htm'] },
  { id: 'css',        label: 'CSS',        exts: ['css'] },
  { id: 'json',       label: 'JSON',       exts: ['json'] },
  { id: 'cpp',        label: 'C++',        exts: ['cpp', 'cc', 'cxx', 'h', 'hpp'] },
  { id: 'csharp',     label: 'C#',         exts: ['cs'] },
  { id: 'java',       label: 'Java',       exts: ['java'] }
];

function detectLanguage(filename) {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  for (const lang of LANGUAGES) {
    if (lang.exts.includes(ext)) return lang.id;
  }
  return 'plaintext';
}

// ----------------------------------------------------------------------
// Syntax highlight rules (regex -> class name)
// ----------------------------------------------------------------------

const LANG_RULES = {
  javascript: [
    [/\/\/.*$/gm, 'tok-comment'],
    [/\/\*[\s\S]*?\*\//g, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|this|class|extends|super|import|export|from|as|async|await|try|catch|finally|throw|of|in|typeof|instanceof|null|undefined|true|false)\b/g, 'tok-keyword'],
    [/\b\d+(\.\d+)?\b/g, 'tok-number']
  ],
  typescript: [
    [/\/\/.*$/gm, 'tok-comment'],
    [/\/\*[\s\S]*?\*\//g, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|this|class|extends|super|import|export|from|as|async|await|try|catch|finally|throw|of|in|typeof|instanceof|interface|type|enum|public|private|protected|readonly|null|undefined|true|false)\b/g, 'tok-keyword'],
    [/\b\d+(\.\d+)?\b/g, 'tok-number']
  ],
  python: [
    [/#.*$/gm, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/\b(def|class|return|if|elif|else|for|while|in|not|and|or|import|from|as|try|except|finally|raise|with|pass|break|continue|None|True|False|self|lambda|yield|global|nonlocal|is)\b/g, 'tok-keyword'],
    [/\b\d+(\.\d+)?\b/g, 'tok-number']
  ],
  html: [
    [/<!--[\s\S]*?-->/g, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/(&lt;\/?|\/?&gt;)/g, 'tok-keyword'],
    [/\b([a-zA-Z][a-zA-Z0-9-]*)(?==)/g, 'tok-builtin']
  ],
  css: [
    [/\/\*[\s\S]*?\*\//g, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/(@[a-zA-Z-]+)/g, 'tok-keyword'],
    [/([a-zA-Z-]+)(\s*:)/g, 'tok-builtin'],
    [/(#[0-9a-fA-F]{3,8})\b/g, 'tok-number']
  ],
  json: [
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/(\btrue\b|\bfalse\b|\bnull\b)/g, 'tok-keyword'],
    [/-?\b\d+(\.\d+)?\b/g, 'tok-number']
  ],
  cpp: [
    [/\/\/.*$/gm, 'tok-comment'],
    [/\/\*[\s\S]*?\*\//g, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/\b(const|int|float|double|char|void|bool|long|short|unsigned|signed|return|if|else|for|while|do|switch|case|break|continue|new|delete|this|class|struct|public|private|protected|virtual|using|namespace|template|typename|nullptr|true|false)\b/g, 'tok-keyword'],
    [/\b\d+(\.\d+)?\b/g, 'tok-number']
  ],
  csharp: [
    [/\/\/.*$/gm, 'tok-comment'],
    [/\/\*[\s\S]*?\*\//g, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/\b(using|namespace|class|struct|interface|public|private|protected|internal|static|void|int|float|double|bool|string|char|var|return|if|else|for|while|do|switch|case|break|continue|new|this|base|null|true|false|async|await|try|catch|finally|throw)\b/g, 'tok-keyword'],
    [/\b\d+(\.\d+)?\b/g, 'tok-number']
  ],
  java: [
    [/\/\/.*$/gm, 'tok-comment'],
    [/\/\*[\s\S]*?\*\//g, 'tok-comment'],
    [/(['"`])((?:\\.|(?!\1).)*)\1/g, 'tok-string'],
    [/\b(package|import|class|interface|extends|implements|public|private|protected|static|final|void|int|float|double|boolean|char|long|short|byte|return|if|else|for|while|do|switch|case|break|continue|new|this|super|null|true|false|try|catch|finally|throw|throws)\b/g, 'tok-keyword'],
    [/\b\d+(\.\d+)?\b/g, 'tok-number']
  ]
};

function escapeHtml(s) {
  return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

function highlight(code, lang) {
  const escaped = escapeHtml(code);
  const rules = LANG_RULES[lang] || [];
  // Apply rules in sequence, on already-escaped text. We split tokens with
  // placeholder markers so later rules don't stomp earlier ones.
  const tokens = [];
  let working = escaped;
  let i = 0;
  for (const [regex, cls] of rules) {
    working = working.replace(regex, (m) => {
      const id = `\u0000T${i++}\u0000`;
      tokens.push({ id, cls, m });
      return id;
    });
  }
  // Escape remaining placeholder chars
  let out = working.replace(/\u0000T(\d+)\u0000/g, (full, n) => {
    const t = tokens.find((x) => x.id.endsWith('T' + n + '\u0000'));
    if (!t) return full;
    return `<span class="${t.cls}">${t.m}</span>`;
  });
  return out;
}

// ----------------------------------------------------------------------
// Editor App
// ----------------------------------------------------------------------

const EditorApp = {
  id: 'editor',
  title: 'Code Editor',
  icon: '📝',

  factory(container) {
    const state = {
      tabs: [],          // [{ id, name, path, content, language, dirty, undoStack, redoStack }]
      activeTabId: null,
      nextTabId: 1,
      search: { open: false, term: '', replace: '' }
    };

    const root = document.createElement('div');
    root.className = 'editor-app';
    root.innerHTML = `
      <div class="editor-toolbar">
        <button data-action="new">+ New</button>
        <button data-action="open">📂 Open</button>
        <button data-action="save">💾 Save</button>
        <button data-action="saveas">Save As</button>
        <span class="toolbar-sep"></span>
        <button data-action="copy">📋 Copy</button>
        <button data-action="copyfile">COPY FILE</button>
        <button data-action="paste">📥 Paste</button>
        <span class="toolbar-sep"></span>
        <button data-action="undo">↶ Undo</button>
        <button data-action="redo">↷ Redo</button>
        <span class="toolbar-sep"></span>
        <button data-action="search">🔍 Find</button>
        <button data-action="replace">🔁 Replace</button>
        <span class="toolbar-sep"></span>
        <button data-action="claude">✨ OPEN CLAUDE</button>
        <span class="toolbar-sep"></span>
        <select class="editor-lang-select"></select>
        <span class="toolbar-info" id="editor-info"></span>
      </div>
      <div class="editor-tabs" id="editor-tabs"></div>
      <div class="editor-main">
        <div class="editor-gutter" id="editor-gutter">1</div>
        <div class="editor-textarea-wrap">
          <pre class="editor-highlight" id="editor-highlight"><code></code></pre>
          <textarea class="editor-textarea" id="editor-textarea" spellcheck="false" wrap="off"></textarea>
        </div>
      </div>
      <div class="editor-status">
        <span class="editor-status-lang">Plain Text</span>
        <span class="editor-status-pos">Ln 1, Col 1</span>
        <span class="editor-status-size">0 chars</span>
        <span class="editor-status-saved editor-saved">No file open</span>
      </div>
    `;
    container.appendChild(root);

    const tabsEl = root.querySelector('#editor-tabs');
    const textarea = root.querySelector('#editor-textarea');
    const highlightPre = root.querySelector('#editor-highlight');
    const highlightCode = highlightPre.querySelector('code');
    const gutter = root.querySelector('#editor-gutter');
    const langSelect = root.querySelector('.editor-lang-select');
    const statusLang = root.querySelector('.editor-status-lang');
    const statusPos = root.querySelector('.editor-status-pos');
    const statusSize = root.querySelector('.editor-status-size');
    const statusSaved = root.querySelector('.editor-status-saved');
    const infoEl = root.querySelector('#editor-info');

    // Fill language select
    for (const lang of LANGUAGES) {
      const opt = document.createElement('option');
      opt.value = lang.id;
      opt.textContent = lang.label;
      langSelect.appendChild(opt);
    }

    // ---------------------------------------------------------------
    // Tab management
    // ---------------------------------------------------------------

    const newTab = (name, path, content, language) => {
      const tab = {
        id: state.nextTabId++,
        name,
        path: path || null,
        content: content || '',
        language: language || (path ? detectLanguage(path) : 'plaintext'),
        dirty: false,
        undoStack: [],
        redoStack: [],
        selectionStart: 0,
        selectionEnd: 0
      };
      state.tabs.push(tab);
      state.activeTabId = tab.id;
      renderTabs();
      renderActive();
      return tab;
    };

    const closeTab = (id) => {
      const tab = state.tabs.find((t) => t.id === id);
      if (!tab) return;
      if (tab.dirty && !confirm(`Discard changes to ${tab.name}?`)) return;
      state.tabs = state.tabs.filter((t) => t.id !== id);
      if (state.activeTabId === id) {
        state.activeTabId = state.tabs.length ? state.tabs[state.tabs.length - 1].id : null;
      }
      renderTabs();
      renderActive();
    };

    const renderTabs = () => {
      tabsEl.innerHTML = '';
      for (const tab of state.tabs) {
        const el = document.createElement('div');
        el.className = 'editor-tab' + (tab.id === state.activeTabId ? ' active' : '');
        el.style.cssText = 'padding:6px 10px;border-right:1px solid var(--nexus-border);cursor:pointer;font-size:11px;display:flex;align-items:center;gap:6px;background:' +
          (tab.id === state.activeTabId ? 'rgba(0,255,136,0.14)' : 'rgba(0,0,0,0.3)') + ';color:' +
          (tab.id === state.activeTabId ? 'var(--accent)' : 'var(--nexus-fg)') + ';';
        el.innerHTML = `
          <span>${tab.dirty ? '●' : ''}${this._escape(tab.name)}</span>
          <span class="editor-tab-close" style="opacity:0.6;cursor:pointer;">✕</span>
        `;
        el.addEventListener('click', (e) => {
          if (e.target.classList.contains('editor-tab-close')) return;
          state.activeTabId = tab.id;
          renderTabs();
          renderActive();
        });
        el.querySelector('.editor-tab-close').addEventListener('click', (e) => {
          e.stopPropagation();
          closeTab(tab.id);
        });
        tabsEl.appendChild(el);
      }
      // Add a "+" tab button
      const addBtn = document.createElement('div');
      addBtn.style.cssText = 'padding:6px 10px;cursor:pointer;font-size:12px;color:var(--nexus-fg);opacity:0.5;';
      addBtn.textContent = '+';
      addBtn.addEventListener('click', () => newTab('untitled', null, '', 'plaintext'));
      tabsEl.appendChild(addBtn);

      // Style tabs row
      tabsEl.style.cssText = 'display:flex;background:rgba(0,0,0,0.4);border-bottom:1px solid var(--nexus-border);overflow-x:auto;';
    };

    const activeTab = () => state.tabs.find((t) => t.id === state.activeTabId);

    const renderActive = () => {
      const tab = activeTab();
      if (!tab) {
        textarea.value = '';
        highlightCode.innerHTML = '';
        gutter.textContent = '1';
        statusLang.textContent = 'Plain Text';
        statusPos.textContent = 'Ln 1, Col 1';
        statusSize.textContent = '0 chars';
        statusSaved.textContent = 'No file open';
        statusSaved.className = 'editor-status-saved';
        langSelect.value = 'plaintext';
        infoEl.textContent = '';
        return;
      }
      textarea.value = tab.content;
      langSelect.value = tab.language;
      statusLang.textContent = (LANGUAGES.find((l) => l.id === tab.language) || {}).label || 'Plain Text';
      updateHighlight();
      updateGutter();
      updateStatus();
    };

    const updateHighlight = () => {
      const tab = activeTab();
      if (!tab) return;
      const code = tab.content;
      // Append a trailing newline so the last line highlights properly
      const highlighted = highlight(code + '\n', tab.language);
      highlightCode.innerHTML = highlighted;
    };

    const updateGutter = () => {
      const tab = activeTab();
      if (!tab) return;
      const lines = tab.content.split('\n').length;
      let g = '';
      for (let i = 1; i <= Math.max(1, lines); i++) g += i + '\n';
      gutter.textContent = g;
    };

    const updateStatus = () => {
      const tab = activeTab();
      if (!tab) return;
      statusSize.textContent = `${tab.content.length} chars`;
      const pos = textarea.selectionStart;
      const before = tab.content.substring(0, pos);
      const lineNum = before.split('\n').length;
      const lastNl = before.lastIndexOf('\n');
      const col = pos - (lastNl + 1) + 1;
      statusPos.textContent = `Ln ${lineNum}, Col ${col}`;
      statusSaved.textContent = tab.dirty
        ? '● Unsaved changes'
        : (tab.path ? `✓ ${tab.path}` : 'Untitled');
      statusSaved.className = 'editor-status-saved ' + (tab.dirty ? 'editor-unsaved' : 'editor-saved');
      infoEl.textContent = tab.path ? tab.path : '(unsaved)';
    };

    // Sync textarea scroll -> highlight & gutter
    textarea.addEventListener('scroll', () => {
      highlightPre.scrollTop = textarea.scrollTop;
      highlightPre.scrollLeft = textarea.scrollLeft;
      gutter.scrollTop = textarea.scrollTop;
    });

    // Track undo/redo on tab level
    const pushUndo = (tab) => {
      tab.undoStack.push({ content: tab.content, sel: tab.selectionStart });
      if (tab.undoStack.length > 200) tab.undoStack.shift();
      tab.redoStack.length = 0;
    };

    textarea.addEventListener('input', () => {
      const tab = activeTab();
      if (!tab) return;
      pushUndo(tab);
      tab.content = textarea.value;
      tab.dirty = true;
      updateHighlight();
      updateGutter();
      updateStatus();
      renderTabs();
    });

    textarea.addEventListener('keyup', () => {
      const tab = activeTab();
      if (!tab) return;
      tab.selectionStart = textarea.selectionStart;
      tab.selectionEnd = textarea.selectionEnd;
      updateStatus();
    });
    textarea.addEventListener('click', () => {
      const tab = activeTab();
      if (!tab) return;
      tab.selectionStart = textarea.selectionStart;
      tab.selectionEnd = textarea.selectionEnd;
      updateStatus();
    });

    textarea.addEventListener('keydown', (e) => {
      const tab = activeTab();
      if (!tab) return;

      // Ctrl+S / Cmd+S
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) saveAsTab(tab); else saveTab(tab);
        return;
      }
      // Ctrl+O
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        openFile();
        return;
      }
      // Ctrl+N
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        newTab('untitled', null, '', 'plaintext');
        return;
      }
      // Ctrl+F
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        openSearch(false);
        return;
      }
      // Ctrl+H
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        openSearch(true);
        return;
      }
      // Ctrl+Z / Ctrl+Y
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo(tab);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        redo(tab);
        return;
      }
      // Ctrl+C / Ctrl+X / Ctrl+V -> handled natively, but we ensure status updates
      // Tab key -> insert spaces
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const indent = '    ';
        textarea.setRangeText(indent, start, end, 'end');
        textarea.dispatchEvent(new Event('input'));
      }
    });

    const undo = (tab) => {
      if (tab.undoStack.length === 0) return;
      const last = tab.undoStack.pop();
      tab.redoStack.push({ content: tab.content, sel: tab.selectionStart });
      tab.content = last.content;
      tab.dirty = true;
      textarea.value = tab.content;
      textarea.selectionStart = textarea.selectionEnd = last.sel;
      updateHighlight(); updateGutter(); updateStatus(); renderTabs();
    };
    const redo = (tab) => {
      if (tab.redoStack.length === 0) return;
      const next = tab.redoStack.pop();
      tab.undoStack.push({ content: tab.content, sel: tab.selectionStart });
      tab.content = next.content;
      tab.dirty = true;
      textarea.value = tab.content;
      textarea.selectionStart = textarea.selectionEnd = next.sel;
      updateHighlight(); updateGutter(); updateStatus(); renderTabs();
    };

    // ---------------------------------------------------------------
    // Toolbar actions
    // ---------------------------------------------------------------

    root.querySelector('[data-action="new"]').addEventListener('click', () => {
      newTab('untitled', null, '', 'plaintext');
      textarea.focus();
    });

    root.querySelector('[data-action="open"]').addEventListener('click', openFile);

    async function openFile() {
      // Pick file via Electron dialog through the files:pickFolder-style helper.
      // We don't have a file picker, so let's use shell.showItemInFolder workaround:
      // instead, just prompt for a path. For UX, we use showSaveDialog-style API.
      // Simplest v1: use the existing files:pickFolder approach but for files - need to add to main.
      // For now, prompt the user for a path via input.
      const path = prompt('Open file - enter full path (e.g. C:\\Users\\you\\file.js):');
      if (!path) return;
      const res = await window.nexus.files.read(path);
      if (res.ok) {
        const name = path.split(/[\\/]/).pop();
        newTab(name, path, res.content, detectLanguage(path));
        window.nexusNotify?.show('Editor', `Opened ${name}`);
      } else {
        window.nexusNotify?.show('Editor', `Open failed: ${res.error}`);
      }
    }

    root.querySelector('[data-action="save"]').addEventListener('click', () => {
      const tab = activeTab();
      if (tab) saveTab(tab);
    });

    root.querySelector('[data-action="saveas"]').addEventListener('click', () => {
      const tab = activeTab();
      if (tab) saveAsTab(tab);
    });

    async function saveTab(tab) {
      if (!tab.path) return saveAsTab(tab);
      const res = await window.nexus.files.write(tab.path, tab.content);
      if (res.ok) {
        tab.dirty = false;
        updateStatus();
        renderTabs();
        window.nexusNotify?.show('Editor', `Saved ${tab.name}`);
      } else {
        window.nexusNotify?.show('Editor', `Save failed: ${res.error}`);
      }
    }

    async function saveAsTab(tab) {
      const path = prompt('Save as - enter full path:', tab.path || (tab.name.toLowerCase().endsWith(tab.language) ? tab.name : tab.name + '.txt'));
      if (!path) return;
      const res = await window.nexus.files.write(path, tab.content);
      if (res.ok) {
        tab.path = path;
        tab.name = path.split(/[\\/]/).pop();
        tab.dirty = false;
        if (!tab.language || tab.language === 'plaintext') tab.language = detectLanguage(path);
        renderTabs();
        updateStatus();
        window.nexusNotify?.show('Editor', `Saved to ${path}`);
      } else {
        window.nexusNotify?.show('Editor', `Save failed: ${res.error}`);
      }
    }

    // ---------------------------------------------------------------
    // Copy / Paste / Open Claude workflow
    // ---------------------------------------------------------------

    const copyToClipboard = async (text) => {
      try {
        await navigator.clipboard.writeText(text);
        window.nexusNotify?.show('Editor', 'Copied to clipboard.');
      } catch (err) {
        // Fallback
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch {}
        ta.remove();
        window.nexusNotify?.show('Editor', 'Copied (fallback).');
      }
    };

    root.querySelector('[data-action="copy"]').addEventListener('click', () => {
      const tab = activeTab();
      if (!tab) return;
      const sel = textarea.value.substring(textarea.selectionStart, textarea.selectionEnd);
      copyToClipboard(sel || tab.content);
    });

    root.querySelector('[data-action="copyfile"]').addEventListener('click', () => {
      const tab = activeTab();
      if (!tab) return;
      copyToClipboard(tab.content);
    });

    root.querySelector('[data-action="paste"]').addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        textarea.setRangeText(text, start, end, 'end');
        textarea.dispatchEvent(new Event('input'));
      } catch (err) {
        window.nexusNotify?.show('Editor', `Paste failed: ${err.message}`);
      }
    });

    root.querySelector('[data-action="claude"]').addEventListener('click', async () => {
      // Make sure the active code is on the clipboard, then open Claude in the
      // user's default browser. We do NOT bypass any website security.
      const tab = activeTab();
      if (tab && textarea.selectionStart !== textarea.selectionEnd) {
        await copyToClipboard(textarea.value.substring(textarea.selectionStart, textarea.selectionEnd));
      } else if (tab) {
        await copyToClipboard(tab.content);
      }
      const res = await window.nexus.window.openExternal('https://claude.ai');
      if (res && res.ok) {
        window.nexusNotify?.show('Editor', 'Opened Claude.ai. Paste with Ctrl+V.');
      } else {
        window.nexusNotify?.show('Editor', `Open failed: ${res?.error || 'unknown'}`);
      }
    });

    // ---------------------------------------------------------------
    // Search / Replace
    // ---------------------------------------------------------------

    function openSearch(withReplace) {
      const tab = activeTab();
      if (!tab) {
        window.nexusNotify?.show('Editor', 'Open or create a file first.');
        return;
      }
      const term = prompt(withReplace ? 'Find:' : 'Find (Ctrl+F):', state.search.term);
      if (term === null) return;
      state.search.term = term;
      if (withReplace) {
        const repl = prompt('Replace with:', state.search.replace);
        if (repl === null) return;
        state.search.replace = repl;
        const before = tab.content;
        tab.content = tab.content.split(term).join(repl);
        if (before !== tab.content) {
          tab.dirty = true;
          textarea.value = tab.content;
          textarea.dispatchEvent(new Event('input'));
          window.nexusNotify?.show('Editor', `Replaced ${before.split(term).length - 1} occurrence(s).`);
        }
      } else {
        // Jump to first match
        const idx = tab.content.indexOf(term);
        if (idx < 0) {
          window.nexusNotify?.show('Editor', 'No match.');
        } else {
          textarea.focus();
          textarea.selectionStart = idx;
          textarea.selectionEnd = idx + term.length;
          // Scroll into view (rough)
          const lineNum = tab.content.substring(0, idx).split('\n').length;
          const lineHeight = 19.5; // matches CSS
          textarea.scrollTop = Math.max(0, (lineNum - 5) * lineHeight);
          updateStatus();
        }
      }
    }

    root.querySelector('[data-action="search"]').addEventListener('click', () => openSearch(false));
    root.querySelector('[data-action="replace"]').addEventListener('click', () => openSearch(true));

    // Language change
    langSelect.addEventListener('change', () => {
      const tab = activeTab();
      if (!tab) return;
      tab.language = langSelect.value;
      updateHighlight();
      updateStatus();
    });

    // ---------------------------------------------------------------
    // Init: open a welcome tab
    // ---------------------------------------------------------------

    newTab('welcome', null,
`// Welcome to Nexus Code Editor.
// Try writing some code and use the toolbar:
//   • COPY FILE      - copy the entire current buffer
//   • OPEN CLAUDE    - copy current buffer and open https://claude.ai
//   • Save / Save As - write to any path (writes to Windows system folders are blocked)
//
// Supported syntax highlight: JavaScript, TypeScript, Python, HTML,
// CSS, JSON, C++, C#, Java.

function helloNexus() {
  console.log("NEXUS OS online");
}
`, 'javascript');

    textarea.focus();

    return {
      dispose() {}
    };
  },

  _escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
};

window.registerApp(EditorApp);
