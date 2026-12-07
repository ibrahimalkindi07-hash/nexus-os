/**
 * Nexus OS - Boot sequence
 *
 * Plays a short terminal-style animation then transitions to the desktop.
 */

const BOOT_LINES = [
  { text: 'NEXUS OS v1.0.0', kind: 'ok', delay: 200 },
  { text: 'Copyright (c) Nexus Project. All rights reserved.', kind: 'info', delay: 100 },
  { text: '', kind: 'info', delay: 100 },
  { text: 'Initializing kernel...', kind: 'info', delay: 250 },
  { text: '  [OK] kernel modules loaded', kind: 'ok', delay: 150 },
  { text: 'Loading system modules...', kind: 'info', delay: 200 },
  { text: '  [OK] window manager', kind: 'ok', delay: 100 },
  { text: '  [OK] virtual filesystem', kind: 'ok', delay: 100 },
  { text: '  [OK] notification daemon', kind: 'ok', delay: 100 },
  { text: '  [OK] settings service', kind: 'ok', delay: 100 },
  { text: 'Mounting virtual filesystem...', kind: 'info', delay: 200 },
  { text: '  [OK] /home mounted', kind: 'ok', delay: 100 },
  { text: '  [OK] /notes mounted', kind: 'ok', delay: 100 },
  { text: 'Starting window manager...', kind: 'info', delay: 250 },
  { text: 'Loading applications...', kind: 'info', delay: 200 },
  { text: '  [OK] Files', kind: 'ok', delay: 80 },
  { text: '  [OK] Terminal', kind: 'ok', delay: 80 },
  { text: '  [OK] Code Editor', kind: 'ok', delay: 80 },
  { text: '  [OK] Notes', kind: 'ok', delay: 80 },
  { text: '  [OK] Browser', kind: 'ok', delay: 80 },
  { text: '  [OK] Settings', kind: 'ok', delay: 80 },
  { text: '  [OK] System Info', kind: 'ok', delay: 80 },
  { text: 'Checking network...', kind: 'info', delay: 250 },
  { text: '  [OK] Network: READY', kind: 'ok', delay: 150 },
  { text: '', kind: 'info', delay: 100 },
  { text: 'NEXUS OS READY', kind: 'ok', delay: 200 }
];

async function runBoot() {
  const log = document.getElementById('boot-log');
  const progress = document.getElementById('boot-progress-bar');
  const total = BOOT_LINES.length;

  for (let i = 0; i < BOOT_LINES.length; i++) {
    const line = BOOT_LINES[i];
    const el = document.createElement('span');
    el.className = 'boot-line ' + (line.kind || 'info');
    el.textContent = line.text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    progress.style.width = ((i + 1) / total * 100) + '%';
    await new Promise((r) => setTimeout(r, line.delay));
  }

  await new Promise((r) => setTimeout(r, 400));

  // Transition
  const boot = document.getElementById('boot-screen');
  boot.style.transition = 'opacity 0.5s ease';
  boot.style.opacity = '0';
  setTimeout(() => {
    boot.classList.add('hidden');
    boot.style.opacity = '';
    // Reveal lock screen
    document.getElementById('lock-screen').classList.remove('hidden');
  }, 500);
}

window.runBoot = runBoot;
