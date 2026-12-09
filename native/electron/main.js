"use strict";
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, session, Menu, ipcMain, dialog, screen, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const WEB_ROOT = path.resolve(__dirname, '../../dist/web');
const APP_URL = pathToFileURL(path.join(WEB_ROOT, 'index.html')).href;
const players = new Map();
// Must match --topbar-h and the top bar background in styles.css.
const TITLE_BAR_HEIGHT = 48;
const TITLE_BAR_COLOR = '#1f1f23';
const browserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36';
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// A second instance only hands focus to the first one; it must not open a window.
const primaryInstance = app.requestSingleInstanceLock();
if (!primaryInstance) app.quit();
let mainWindow;
function isWindowLive() { return !!mainWindow && !mainWindow.isDestroyed(); }
function mainWebContentsId() { return isWindowLive() ? mainWindow.webContents.id : null; }
function trusted(event) {
  if (!isWindowLive()) return false;
  return event.sender === mainWindow.webContents && event.senderFrame === mainWindow.webContents.mainFrame && event.senderFrame.url === APP_URL;
}
function configureSession() {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'fullscreen'));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'fullscreen');
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    if (details.webContentsId !== mainWebContentsId()) return callback({ requestHeaders: details.requestHeaders });
    details.requestHeaders['User-Agent'] = browserAgent;
    callback({ requestHeaders: details.requestHeaders });
  });
  session.defaultSession.webRequest.onHeadersReceived({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
    const headers = details.responseHeaders || {};
    if (details.webContentsId === mainWebContentsId() && ['xhr', 'media'].includes(details.resourceType)) {
      for (const key of Object.keys(headers)) if (key.toLowerCase() === 'access-control-allow-origin') delete headers[key];
      headers['Access-Control-Allow-Origin'] = ['*'];
    }
    callback({ responseHeaders: headers });
  });
}
// Window size, position, maximized and always-on-top state survive restarts.
function windowStateFile() { return path.join(app.getPath('userData'), 'window-state.json'); }
function loadWindowState() {
  try {
    const saved = JSON.parse(fs.readFileSync(windowStateFile(), 'utf8'));
    const bounds = ['x', 'y', 'width', 'height'].every(key => Number.isFinite(saved[key])) ? { x: saved.x, y: saved.y, width: Math.max(800, saved.width), height: Math.max(520, saved.height) } : null;
    // A monitor that is gone must not leave the window off-screen.
    const visible = bounds && screen.getAllDisplays().some(({ workArea: area }) =>
      bounds.x < area.x + area.width - 100 && bounds.x + bounds.width > area.x + 100 && bounds.y >= area.y - 20 && bounds.y < area.y + area.height - 100);
    return { bounds: visible ? bounds : null, maximized: saved.maximized === true, alwaysOnTop: saved.alwaysOnTop === true };
  } catch { return { bounds: null, maximized: false, alwaysOnTop: false }; }
}
function saveWindowState() {
  if (!isWindowLive()) return;
  try {
    fs.writeFileSync(windowStateFile(), JSON.stringify({ ...mainWindow.getNormalBounds(), maximized: mainWindow.isMaximized(), alwaysOnTop: mainWindow.isAlwaysOnTop() }));
  } catch { /* a read-only profile only loses the remembered size */ }
}
function createWindow() {
  Menu.setApplicationMenu(null);
  const windowState = loadWindowState();
  mainWindow = new BrowserWindow({ width: 1360, height: 820, ...windowState.bounds, minWidth: 800, minHeight: 520, alwaysOnTop: windowState.alwaysOnTop,
    // Windows: no separate system title bar; the app's own top bar hosts the
    // minimise/maximise/close buttons (Window Controls Overlay) and drags the window.
    ...(process.platform === 'win32' ? { titleBarStyle: 'hidden', titleBarOverlay: { color: TITLE_BAR_COLOR, symbolColor: '#f5f5f7', height: TITLE_BAR_HEIGHT } } : {}),
    backgroundColor: '#000000', title: 'TCLVPlayer', icon: path.resolve(__dirname, '../../assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false,
      sandbox: true, backgroundThrottling: false, webSecurity: true, navigateOnDragDrop: false } });
  if (windowState.maximized) mainWindow.maximize();
  mainWindow.on('close', saveWindowState);
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => { if (url !== APP_URL) event.preventDefault(); });
  mainWindow.webContents.on('will-attach-webview', event => event.preventDefault());
  mainWindow.webContents.on('render-process-gone', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    dialog.showMessageBox(mainWindow, { type: 'error', message: 'Prehrávač bol ukončený. Obnoviť aplikáciu?', buttons: ['Obnoviť', 'Zavrieť'] }).then(({ response }) => {
      if (!isWindowLive()) return;
      if (response === 0) mainWindow.reload(); else mainWindow.close();
    });
  });
  mainWindow.loadFile(path.join(WEB_ROOT, 'index.html'));
}
// The VLC installer does not add itself to PATH; look in its default locations.
function installedPlayer(player) {
  if (process.platform !== 'win32' || player !== 'vlc') return null;
  const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramW6432].filter(Boolean);
  for (const root of roots) {
    const candidate = path.win32.join(root, 'VideoLAN', 'VLC', 'vlc.exe');
    try { if (fs.statSync(candidate).isFile()) return candidate; } catch { /* not installed here */ }
  }
  return null;
}
ipcMain.handle('set-always-on-top', async (event, enabled) => {
  if (!trusted(event)) throw new Error('Untrusted caller');
  mainWindow.setAlwaysOnTop(enabled === true, 'floating');
  return mainWindow.isAlwaysOnTop();
});
// Only this project's GitHub release pages may be opened (update notice).
ipcMain.handle('open-release-page', async (event, url) => {
  if (!trusted(event)) throw new Error('Untrusted caller');
  if (typeof url !== 'string' || !url.startsWith('https://github.com/bucala/TCLVPlayer/releases/')) throw new Error('Unsupported URL');
  await shell.openExternal(url);
});
ipcMain.handle('get-always-on-top', async event => { if (!trusted(event)) throw new Error('Untrusted caller'); return mainWindow.isAlwaysOnTop(); });
ipcMain.handle('stop-external-player', async event => { if (!trusted(event)) throw new Error('Untrusted caller'); for (const child of players.values()) child.kill(); players.clear(); });
ipcMain.handle('open-external-player', async (event, data) => {
  if (!trusted(event)) throw new Error('Untrusted caller');
  if (!data || !['mpv', 'vlc'].includes(data.player)) throw new Error('Unsupported player');
  let url; try { url = new URL(data.url); } catch { throw new Error('Invalid stream URL'); }
  if (!['http:', 'https:', 'rtsp:', 'rtsps:', 'rtmp:', 'rtmps:'].includes(url.protocol)) throw new Error('Unsupported protocol');
  const command = process.env[data.player === 'mpv' ? 'TCLV_MPV_PATH' : 'TCLV_VLC_PATH'] || installedPlayer(data.player) || data.player;
  const previous = players.get(data.player); if (previous && !previous.killed) previous.kill();
  return new Promise((resolve, reject) => {
    const child = spawn(command, data.player === 'mpv' ? ['--force-window', '--', url.href] : ['--', url.href], { windowsHide: false, stdio: 'ignore' });
    child.once('error', () => reject(new Error('Prehrávač sa nepodarilo spustiť. Skontrolujte inštaláciu a cestu k VLC/mpv.')));
    child.once('spawn', () => { players.set(data.player, child); resolve({ started: true }); });
    child.once('exit', () => { if (players.get(data.player) === child) players.delete(data.player); });
  });
});
app.on('second-instance', () => { if (isWindowLive()) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); } });
if (primaryInstance) app.whenReady().then(() => { configureSession(); createWindow(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); }); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { for (const child of players.values()) child.kill(); });
// No provider URLs or playlists are persisted outside Electron userData.
