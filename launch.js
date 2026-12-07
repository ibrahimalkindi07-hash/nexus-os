/**
 * Nexus OS - Robust Launcher
 *
 * This script makes `npm start` work even when:
 *   - electron isn't on PATH (npm scripts can fail to resolve `.cmd` shims)
 *   - the electron postinstall script didn't download the binary
 *   - the user has NODE_ENV=production or `npm config get omit=dev`
 *
 * Strategy:
 *   1. Try to `require('electron')` to get the binary path.
 *   2. If the binary doesn't exist on disk, run the electron postinstall
 *      ourselves (it downloads the Electron runtime from the configured
 *      mirror, defaulting to the official one).
 *   3. Spawn the binary with the project directory as its argument.
 *
 * This works on Windows, macOS and Linux with no shell-magic.
 */

'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const electronModuleDir = path.join(root, 'node_modules', 'electron');
const electronBin = (() => {
  try {
    return require('electron'); // returns absolute path to the binary
  } catch (err) {
    return null;
  }
})();

function isBinaryPresent(p) {
  if (!p) return false;
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function runPostinstall() {
  // The electron package's install.js downloads the Electron runtime binary
  // into node_modules/electron/dist/. We invoke it manually if it failed
  // during `npm install`.
  return new Promise((resolve, reject) => {
    const installJs = path.join(electronModuleDir, 'install.js');
    if (!fs.existsSync(installJs)) {
      reject(new Error(
        'electron is not installed. Run `npm install` first.\n' +
        'If that fails, try `npm install electron --no-save` directly.'
      ));
      return;
    }
    console.log('[launcher] Electron runtime binary missing. Downloading...');
    const child = spawn(process.execPath, [installJs], {
      stdio: 'inherit',
      cwd: root
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error('electron install.js exited with code ' + code));
    });
  });
}

async function main() {
  if (!fs.existsSync(path.join(electronModuleDir, 'package.json'))) {
    console.error('[launcher] FATAL: electron is not installed.');
    console.error('         Run this in the project folder:');
    console.error('             npm install');
    console.error('         If that fails with network errors, see README.md → Troubleshooting.');
    process.exit(1);
  }

  let bin = electronBin;
  if (!isBinaryPresent(bin)) {
    try {
      await runPostinstall();
    } catch (err) {
      console.error('[launcher] FATAL: failed to download Electron binary.');
      console.error('         ' + (err && err.message ? err.message : err));
      console.error('');
      console.error('         Common causes:');
      console.error('           * antivirus quarantined the binary');
      console.error('           * github.com is blocked / slow on your network');
      console.error('           * proxy / firewall in the way');
      console.error('');
      console.error('         Workarounds:');
      console.error('           1) Disable antivirus for this folder and run `npm run repair`');
      console.error('           2) Set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/');
      console.error('              then run `npm run repair`');
      console.error('           3) Manually download electron-v28.3.3-win32-x64.zip from');
      console.error('              https://github.com/electron/electron/releases/tag/v28.3.3');
      console.error('              and extract into node_modules/electron/dist/');
      process.exit(1);
    }
    // Re-resolve the binary now that the dist is present
    delete require.cache[require.resolve('electron')];
    bin = require('electron');
  }

  if (!isBinaryPresent(bin)) {
    console.error('[launcher] FATAL: Electron binary still not present after install.');
    process.exit(1);
  }

  // Forward any extra CLI args (e.g. `--enable-logging`) plus the project dir
  const extraArgs = process.argv.slice(2);
  const args = ['.', ...extraArgs];

  const child = spawn(bin, args, {
    stdio: 'inherit',
    cwd: root,
    env: process.env
  });

  child.on('error', (err) => {
    console.error('[launcher] failed to spawn electron:', err.message);
    process.exit(1);
  });

  child.on('close', (code) => {
    process.exit(code === null ? 1 : code);
  });
}

main().catch((err) => {
  console.error('[launcher] unhandled error:', err);
  process.exit(1);
});
