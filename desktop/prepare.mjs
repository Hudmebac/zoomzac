// Copies the live game files into desktop/app before an Electron run or build,
// so the website and the desktop app are always the same files. Also reports
// whether the build will be code-signed.

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const dest = join(here, 'app');
const FILES = ['index.html', 'styles.css', 'game.js', 'favicon.ico'];

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

for (const name of FILES) {
  const src = join(root, name);
  if (!existsSync(src)) {
    console.error('Missing game file: ' + src);
    process.exit(1);
  }
  copyFileSync(src, join(dest, name));
}

// Some npm versions block package install scripts, which skips Electron's own
// binary download during `npm ci`. Run that download now if the binary is absent.
const electronDir = join(here, 'node_modules', 'electron');
const electronBin = join(electronDir, 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
if (existsSync(electronDir) && !existsSync(electronBin)) {
  console.log('Electron binary missing — downloading it...');
  const r = spawnSync(process.execPath, [join(electronDir, 'install.js')], { stdio: 'inherit', cwd: here });
  if (r.status !== 0) {
    console.error('Electron download failed. Run: node node_modules/electron/install.js');
    process.exit(1);
  }
}

// electron-builder signs the app and Setup.exe on its own when CSC_LINK and
// CSC_KEY_PASSWORD are set (a .pfx path, or the .pfx in base64). With neither
// set it still builds, just unsigned.
const cert = process.env.CSC_LINK || process.env.WIN_CSC_LINK || '';
const pass = process.env.CSC_KEY_PASSWORD || process.env.WIN_CSC_KEY_PASSWORD || '';

if (cert) {
  const where = cert.length > 260 || cert.startsWith('-----') || cert.startsWith('http')
    ? 'a secret or link'
    : cert;
  console.log('Code signing: ON — certificate from ' + where);
  if (!pass) console.log('Code signing: CSC_KEY_PASSWORD is empty (fine only for a .pfx with no password).');
} else {
  console.log('Code signing: OFF — CSC_LINK is not set, so Setup.exe will be unsigned.');
}
console.log('Copied ' + FILES.join(', ') + ' into desktop/app.');
