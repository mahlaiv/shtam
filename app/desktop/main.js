// Штам для Windows, macOS і Linux
const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('node:path');
const cloud = require('./cloud.js');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();
let win;
// Steam: якщо гру відкрили повз Steam, вона перезапускається через нього
if (cloud.start()) app.quit();
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 960, minHeight: 600, backgroundColor: '#07090b', show: false, title: 'Штам',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, backgroundThrottling: true },
  });
  cloud.bind(ipcMain, () => win);
  win.once('ready-to-show', () => { win.show(); if (!process.argv.includes('--window')) win.setFullScreen(true); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  // гра просить лише буфер обміну, повний екран і захват курсора
  win.webContents.session.setPermissionRequestHandler((_, p, cb) => cb(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock', 'persistent-storage'].includes(p)));
  win.loadFile('www/index.html');
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
