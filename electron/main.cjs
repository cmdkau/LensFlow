const { app, BrowserWindow } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const port = Number(process.env.PORT) || 3000;
const appUrl = `http://127.0.0.1:${port}`;
const isProduction = process.argv.includes('--production');
let serverProcess;
let mainWindow;

function startServer() {
  const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  serverProcess = spawn(npmCommand, ['run', isProduction ? 'start' : 'dev'], {
    cwd: path.resolve(__dirname, '..'),
    env: {
      ...process.env,
      ...(isProduction ? { NODE_ENV: 'production' } : {}),
    },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  serverProcess.on('error', (error) => {
    console.error('Could not start the LensFlow server:', error);
  });
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (serverProcess?.exitCode !== null && serverProcess?.exitCode !== undefined) {
      throw new Error(`LensFlow server exited with code ${serverProcess.exitCode}`);
    }

    try {
      const response = await fetch(appUrl);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(`LensFlow server did not become available at ${appUrl}`);
}

async function createWindow() {
  startServer();
  await waitForServer();

  mainWindow = new BrowserWindow({
    width: 420,
    height: 760,
    minWidth: 360,
    minHeight: 600,
    title: 'LensFlow',
    backgroundColor: '#101116',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  await mainWindow.loadURL(appUrl);
}

app.whenReady().then(createWindow).catch((error) => {
  console.error(error);
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow().catch((error) => {
      console.error(error);
      app.quit();
    });
  }
});
