'use strict';

/* ZoomZac desktop shell.
   The game itself is the same static folder the website serves: prepare.mjs
   copies index.html, styles.css, game.js and favicon.ico into app/ before the
   installer is built, and this window loads that copy from disk. */

const path = require('node:path');
const { app, BrowserWindow, Menu, shell } = require('electron');

const GAME_PAGE = path.join(__dirname, 'app', 'index.html');

// Lets the page tell the desktop app apart from a browser (game.js hides the
// download button only when the user agent carries this tag).
app.userAgentFallback = app.userAgentFallback + ' ZoomZacDesktop/' + app.getVersion();

function openExternal(url) {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url);
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 720,
    minHeight: 480,
    show: false,
    backgroundColor: '#05060f',
    title: 'ZoomZac',
    icon: path.join(__dirname, 'app', 'favicon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });

  // Links to other sites open in the normal browser, not inside the game.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      openExternal(url);
    }
  });

  win.loadFile(GAME_PAGE);
}

// One window only: a second click on the shortcut brings the game forward.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
