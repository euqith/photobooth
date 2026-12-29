import { app, BrowserWindow, protocol, net, Menu, screen, shell, session } from 'electron';
import path from 'path';

// Must be set before importing ../server/index so top-level managers use writable userData & Cloud API
if (app.isPackaged) {
  process.env.PHOTOEZ_DATA_DIR = app.getPath('userData');
  if (!process.env.CLOUD_API_URL) {
    process.env.CLOUD_API_URL = 'https://photoez.kurisu.id';
  }
}

import { startServer, stopServer } from '../server/index';
import { UpdaterService } from '../server/updater/updaterService';

let mainWindow: BrowserWindow | null = null;
const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
const isStrictKiosk = process.env.KIOSK_LOCKDOWN === 'true';

// Epic 10.2: Hardware GPU Acceleration flags for smooth 60fps video & Live View on i5 Gen 6
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

// Epic 10.2: Single-Instance Lock so app never opens multiple copies
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

async function createWindow() {
  const updater = UpdaterService.getInstance();
  updater.setCurrentVersion(app.getVersion());
  updater.setOpenInstallerHandler(async (filePath) => {
    // 1. Kill headless digiCamControl & close Express server BEFORE launching installer so no files are locked
    await stopServer().catch(() => {});
    // 2. Exit fullscreen & hide kiosk window so Windows UAC prompt is never buried behind fullscreen
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(false);
      mainWindow.hide();
    }
    return shell.openPath(filePath);
  });
  updater.setBeforeInstallQuitHandler(() => {
    app.releaseSingleInstanceLock();
    app.exit(0);
  });

  // Start embedded Express + Socket.io server (automatically picks next port if 4000 is busy)
  const serverPort = await startServer(4000);

  // Epic 10.1: Disable default menu bar in Kiosk mode
  if (!isDev) {
    Menu.setApplicationMenu(null);
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const { x, y, width, height } = primaryDisplay.bounds;

  mainWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    icon: path.resolve(__dirname, '../../public/icon.png'),
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: true,
    fullscreen: true,
    kiosk: isStrictKiosk,
    frame: false,
    alwaysOnTop: false,
    autoHideMenuBar: true,
    backgroundColor: '#0F1117',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const bounds = screen.getPrimaryDisplay().bounds;
    mainWindow.setBounds(bounds);
    mainWindow.setFullScreen(true);
    mainWindow.show();
    mainWindow.focus();
  });

  // Touchscreen optimizations: disable pinch-to-zoom in kiosk mode
  mainWindow.webContents.setVisualZoomLevelLimits(1, 1);

  // Epic 10.1: Block unauthorized external navigations
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('http://localhost') && !url.startsWith('http://127.0.0.1') && !url.startsWith('file://')) {
      e.preventDefault();
    }
  });

  // Epic 10.1: Block dangerous OS/Browser shortcuts only in strict kiosk lockdown mode
  if (isStrictKiosk) {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      const isControlOrCmd = input.control || input.meta;
      const key = input.key.toLowerCase();
      const blockedCtrlKeys = ['r', 'w', 'i', 'u'];
      if (
        key === 'f5' ||
        key === 'f11' ||
        (input.alt && key === 'f4') ||
        (isControlOrCmd && blockedCtrlKeys.includes(key))
      ) {
        event.preventDefault();
      }
    });
  }

  // Epic 10.2: Watchdog Auto-Recovery if renderer process crashes
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[Watchdog] Renderer process gone:', details.reason);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.reload();
    }
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadURL(`http://localhost:${serverPort}`);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Register custom media:// protocol to safely stream local captured files without CSP errors
app.whenReady().then(() => {
  // Auto-grant camera/media permissions for HDMI Capture Card (WebRTC getUserMedia) in kiosk mode
  const allowedPermissions = new Set(['media', 'mediaKeySystem', 'display-capture', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission));
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission);
  });

  protocol.handle('media', (request) => {
    const filePath = request.url.replace('media://', '');
    return net.fetch(`file://${path.resolve(filePath)}`);
  });

  if (gotTheLock) {
    createWindow();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && gotTheLock) createWindow();
  });
});

app.on('before-quit', () => {
  void stopServer();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
