const { app, BrowserWindow, session } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');

let mainWindow = null;
let backendProcess = null;

function isBackendReady(url = 'http://127.0.0.1:8000/health') {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function startLocalBackendIfPresent() {
  const repoRoot = path.resolve(__dirname, '..');
  const venvPython = path.join(repoRoot, 'backend', 'venv', 'Scripts', 'python.exe');
  if (!fs.existsSync(venvPython)) return;

  backendProcess = spawn(
    venvPython,
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000'],
    {
      cwd: path.join(repoRoot, 'backend'),
      windowsHide: true,
      stdio: 'ignore',
    }
  );
}

async function waitForBackend(attempts = 20) {
  for (let i = 0; i < attempts; i++) {
    if (await isBackendReady()) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function createWindow() {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = ['media', 'display-capture', 'audioCapture', 'videoCapture', 'notifications'];
    callback(allowed.includes(permission));
  });

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'web', 'public', 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const alreadyRunning = await isBackendReady();
  if (!alreadyRunning) {
    startLocalBackendIfPresent();
  }

  const ready = alreadyRunning || (await waitForBackend(18));
  if (ready) {
    await mainWindow.loadURL('http://127.0.0.1:8000/');
    return;
  }

  const packagedDist = path.join(process.resourcesPath || '', 'web-dist', 'index.html');
  const devDist = path.join(__dirname, '..', 'web', 'dist', 'index.html');
  const targetFile = fs.existsSync(packagedDist) ? packagedDist : devDist;
  if (fs.existsSync(targetFile)) {
    await mainWindow.loadFile(targetFile);
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (backendProcess) {
    try {
      backendProcess.kill();
    } catch (_) {}
  }
  if (process.platform !== 'darwin') app.quit();
});
