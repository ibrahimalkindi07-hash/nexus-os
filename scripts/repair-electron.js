/**
 * Nexus OS - Electron repair script
 *
 * Forces a re-download of the Electron runtime binary. Run with:
 *
 *     npm run repair
 *
 * Honors the `ELECTRON_MIRROR` environment variable if set, so you can
 * point at a faster mirror (e.g. https://npmmirror.com/mirrors/electron/)
 * if github.com is blocked.
 */

'use strict';

const { spawn } = require('child_process');
const path = require('path');

const electronDir = path.join(__dirname, '..', 'node_modules', 'electron');
const installJs = path.join(electronDir, 'install.js');

const child = spawn(process.execPath, [installJs], {
  stdio: 'inherit',
  env: {
    ...process.env,
    force_no_cache: 'true'
  }
});

child.on('close', (code) => process.exit(code === null ? 1 : code));
