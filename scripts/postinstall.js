/**
 * Nexus OS - Postinstall helper
 *
 * Runs after `npm install`. It checks whether the Electron runtime binary
 * is actually present on disk and, if not, retries the download.
 *
 * Why: on some networks (corporate proxies, slow github.com, antivirus
 * blocking the zip), npm's built-in postinstall for electron fails silently
 * and you end up with `node_modules/electron/` but no `dist/`. This script
 * makes that recoverable without manual zip-downloading.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const root = path.resolve(__dirname, '..');
const electronDir = path.join(root, 'node_modules', 'electron');

if (!fs.existsSync(path.join(electronDir, 'package.json'))) {
  // electron wasn't installed at all - skip silently
  process.exit(0);
}

const distDir = path.join(electronDir, 'dist');
const hasBinary = fs.existsSync(distDir) &&
  fs.readdirSync(distDir).some((f) => f.endsWith('.exe') || f === 'electron' || f === 'Electron.app');

if (hasBinary) {
  console.log('[nexus postinstall] Electron binary present, nothing to do.');
  process.exit(0);
}

console.log('[nexus postinstall] Electron binary missing. Running electron install.js...');
const installJs = path.join(electronDir, 'install.js');
const child = spawn(process.execPath, [installJs], {
  stdio: 'inherit',
  cwd: root
});

child.on('close', (code) => {
  if (code === 0) {
    console.log('[nexus postinstall] Electron binary installed.');
    process.exit(0);
  } else {
    console.warn('[nexus postinstall] electron install.js failed (exit ' + code + ').');
    console.warn('         This is usually a network / antivirus issue.');
    console.warn('         Try `npm run repair` after fixing it, or see README.md.');
    // Don't fail the install - launch.js will retry with better diagnostics.
    process.exit(0);
  }
});
