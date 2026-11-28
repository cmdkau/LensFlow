const { app, BrowserWindow, globalShortcut, ipcMain, screen, Tray, Menu, desktopCapturer } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const port = Number(process.env.PORT) || 3000;
const appUrl = `http://127.0.0.1:${port}`;
const isProduction = process.argv.includes('--production');
let serverProcess;
let mainWindow;
let tray;
let pinned = true;
let normalBounds;
let isSnipping = false;

function restoreWidget() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  isSnipping = false;
  if (normalBounds) mainWindow.setBounds(normalBounds);
  normalBounds = undefined;
  mainWindow.show();
}

function startServer() {
  serverProcess = spawn('npm.cmd', ['run', isProduction ? 'start' : 'dev'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, ...(isProduction ? { NODE_ENV: 'production' } : {}) },
    stdio: 'inherit',
    shell: true,
  });
  serverProcess.on('error', (error) => console.error('Could not start the LensFlow server:', error));
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (serverProcess?.exitCode !== null && serverProcess?.exitCode !== undefined) {
      throw new Error(`LensFlow server exited with code ${serverProcess.exitCode}`);
    }
    try { if ((await fetch(appUrl)).ok) return; } catch { /* server is starting */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`LensFlow server did not become available at ${appUrl}`);
}

async function captureScreen() {
  const display = screen.getPrimaryDisplay();
  normalBounds = mainWindow.getBounds();
  isSnipping = true;
  try {
    mainWindow.hide();
    await new Promise((resolve) => setTimeout(resolve, 180));
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: display.size });
    const source = sources.find((item) => item.display_id === String(display.id)) || sources[0];
    if (!source || source.thumbnail.isEmpty()) throw new Error('Could not capture the screen.');
    mainWindow.setBounds(display.bounds);
    mainWindow.setAlwaysOnTop(true);
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('screen-snip:begin', { image: source.thumbnail.toDataURL() });
  } catch (error) {
    restoreWidget();
    throw error;
  }
}

async function createWindow() {
  startServer();
  await waitForServer();
  mainWindow = new BrowserWindow({
    width: 372, height: 420, minWidth: 360, minHeight: 200,
    title: 'LensFlow', frame: false, show: false, alwaysOnTop: pinned,
    transparent: true, backgroundColor: '#00000000', backgroundMaterial: 'acrylic', hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false },
  });
  await mainWindow.loadURL(appUrl);
  mainWindow.show();
  mainWindow.on('closed', () => { mainWindow = null; });
}

ipcMain.on('window:set-pinned', (_event, value) => {
  pinned = Boolean(value);
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setAlwaysOnTop(pinned);
});
ipcMain.on('window:hide', () => mainWindow?.hide());
ipcMain.on('window:resize-to-widget', (_event, size) => {
  if (!mainWindow || mainWindow.isDestroyed() || isSnipping) return;
  const width = Number(size?.width);
  const height = Number(size?.height);
  if (!Number.isFinite(width) || !Number.isFinite(height)) return;
  mainWindow.setSize(
    Math.max(360, Math.min(420, Math.ceil(width + 12))),
    Math.max(200, Math.min(820, Math.ceil(height + 16))),
    false,
  );
});
ipcMain.on('screen-snip:start', () => captureScreen().catch((error) => {
  console.error('Screen capture failed:', error);
  mainWindow?.webContents.send('screen-snip:error', error.message);
}));
ipcMain.on('screen-snip:cancel', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  restoreWidget();
  mainWindow.webContents.send('screen-snip:cancelled');
});
ipcMain.on('screen-snip:complete', (_event, imageDataUrl) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  restoreWidget();
  mainWindow.webContents.send('screen-snip:completed', imageDataUrl);
});

app.whenReady().then(async () => {
  await createWindow();
  globalShortcut.register('Control+Shift+L', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const point = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(point);
    const workArea = display.workArea;
    const bounds = mainWindow.getBounds();
    const x = Math.max(workArea.x, Math.min(point.x + 12, workArea.x + workArea.width - bounds.width));
    const y = Math.max(workArea.y, Math.min(point.y + 12, workArea.y + workArea.height - bounds.height));
    mainWindow.setBounds({ ...bounds, x, y });
    mainWindow.show();
    mainWindow.focus();
  });
  const trayIcon = await app.getFileIcon(process.execPath, { size: 'small' });
  tray = new Tray(trayIcon);
  tray.setToolTip('LensFlow');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show LensFlow', click: () => { mainWindow?.show(); mainWindow?.focus(); } },
    { label: 'Capture screen text', click: () => captureScreen().catch((e) => console.error(e)) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
  tray.on('click', () => { mainWindow?.show(); mainWindow?.focus(); });
}).catch((error) => { console.error(error); app.quit(); });

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => {
  globalShortcut.unregisterAll();
  tray?.destroy();
  if (serverProcess && serverProcess.exitCode === null) serverProcess.kill();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow().catch((e) => { console.error(e); app.quit(); });
});
