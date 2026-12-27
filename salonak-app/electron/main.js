import { app, BrowserWindow, Menu, ipcMain, dialog } from 'electron';
import path from 'path';
// import { setupIPCBridge } from './ipc/bridge.js';
import { connectDatabase, syncDatabase, closeDatabase } from './config/database.js';

import { fileURLToPath } from 'url';
import { dirname } from 'path';
import updaterPkg from 'electron-updater';
const { autoUpdater } = updaterPkg;
import storePkg from 'electron-store';
const Store = storePkg.default || storePkg;
import http from 'http';
// import LicenseService from './services/license.service.js';
import SecurityService from './services/security.service.js';
import { normalizeThermalHtml as normalizeThermalPrintHtml, resolveTargetPrinter } from './print/thermalPrint.js';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Initialize electron store for app settings
const store = new Store();

let mainWindow;
let splashWindow;
let printServer = null;
let settingsServicePromise = null;
let fingerprintServiceInstance = null;
const isDev = process.env.NODE_ENV === 'development' || (!app.isPackaged && process.env.NODE_ENV !== 'production');

async function getSettingsService() {
  if (!settingsServicePromise) {
    settingsServicePromise = import('./services/settingsService.js').then((module) => module.settingsService);
  }
  return settingsServicePromise;
}

// Single Instance Lock - Prevent multiple instances from running
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Global error handling for the main process
process.on('uncaughtException', (error) => {
  console.error('🔥 Uncaught Exception in Main Process:', error);
  // Optional: show a dialog to the user
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('🔥 Unhandled Rejection at:', promise, 'reason:', reason);
});

// Auto-updater configuration
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    backgroundColor: '#1a1a1a',
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      webSecurity: true,
      sandbox: true
    },
    show: false,
    frame: true,
    titleBarStyle: 'default',
    autoHideMenuBar: false
  });

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    // Open DevTools in development
    mainWindow.webContents.openDevTools();
  } else {
    // Production mode - load from local file
    const indexPath = path.join(__dirname, '../dist/index.html');
    console.log('Loading from:', indexPath);

    mainWindow.loadFile(indexPath).catch(err => {
      console.error('Failed to load index.html:', err);
      console.error('Looking in:', indexPath);
      console.error('Directory contents:', __dirname);
    });
  }

  // Add error handling for loading failures
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load:', errorCode, errorDescription);
  });

  // Log when page finishes loading
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Page loaded successfully');
  });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    mainWindow.show();
    mainWindow.focus();
  });

  // Handle window close
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Create application menu
  createMenu();

  // Check for updates (production only)
  if (!isDev) {
    setTimeout(() => {
      autoUpdater.checkForUpdates();
    }, 3000);
  }
}

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Settings',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            mainWindow.webContents.send('open-settings');
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'delete' },
        { type: 'separator' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(isDev ? [{ type: 'separator' }, { role: 'toggleDevTools' }] : [])
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'close' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About Salonak System',
              message: 'Salonak Management System',
              detail: `Version: ${app.getVersion()}\nElectron: ${process.versions.electron}\nChrome: ${process.versions.chrome}\nNode: ${process.versions.node}`,
              buttons: ['OK']
            });
          }
        },
        {
          label: 'Check for Updates',
          click: () => {
            if (!isDev) {
              autoUpdater.checkForUpdates();
            } else {
              dialog.showMessageBox(mainWindow, {
                type: 'info',
                message: 'Updates are not available in development mode'
              });
            }
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ============================================================================
// HTTP SERVER FOR PRINT REQUESTS FROM BACKEND
// ============================================================================

/**
 * Start HTTP server to receive print requests from backend
 * FR-01, FR-03, FR-04: Silent thermal printing server
 */
function startPrintServer() {
  const PORT = 3456; // Different from backend (5000) and Vite (5173)

  printServer = http.createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/print') {
      let body = '';
      req.on('data', chunk => { body += chunk.toString(); });
      req.on('end', async () => {
        try {
          const { html, invoiceNumber, printerName } = JSON.parse(body);
          console.log(html, invoiceNumber, printerName);

          console.log(`🖨️  [Print Server] Received request for invoice: ${invoiceNumber}`);



          const printWindow = await createPrintWindow(html);
          const printers = await printWindow.webContents.getPrintersAsync();
          const settingsService = await getSettingsService();
          const settings = await settingsService.getSettings().catch(() => null);
          const targetPrinter = resolveTargetPrinter(printers, printerName || settings?.defaultPrinter);

          if (!targetPrinter) throw new Error('No printer available');
          console.log(`  ↳ Printing to: ${targetPrinter}`);

          const printOptions = await createThermalPrintOptions(printWindow, targetPrinter);

          printWindow.webContents.print(printOptions, (success, failureReason) => {
            setTimeout(() => printWindow.close(), 100);
            if (success) {
              console.log('✅ [Print Server] Print successful');
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: true, printer: targetPrinter }));
            } else {
              console.error('❌ [Print Server] Print failed:', failureReason);
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: false, error: failureReason }));
            }
          });
        } catch (error) {
          console.error('❌ [Print Server] Error:', error);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  printServer.listen(PORT, 'localhost', () => {
    console.log(`\n✅ Thermal print server running on http://localhost:${PORT}/print\n`);
  });
}


// IPC for App Restart (Used by security setup page)
ipcMain.handle('app:restart', () => {
  app.relaunch();
  app.quit();
});

// IPC for saving security config
ipcMain.handle('security:save-config', (event, { hwid, name }) => {
  // مع حماية السيرفر، الجهاز ما يقدرش يصرّح لنفسه
  if (SecurityService.isCloudManaged()) {
    return { success: false, error: 'التفعيل بيتم من لوحة التحكم فقط' };
  }
  return SecurityService.saveConfig(hwid, name);
});

// ============================================================================
// SECURITY WINDOW + REALTIME MONITOR
// ============================================================================
const SECURITY_CHECK_INTERVAL = 30 * 1000;
let securityWindow = null;
let securityTimer = null;

const checkDeviceAccess = () => SecurityService.verify(app.getPath('userData'));

function showSecurityWindow(access) {
  securityWindow = new BrowserWindow({
    width: 800,
    height: 600,
    resizable: true,
    frame: true,
    webPreferences: {
      nodeIntegration: true, // صفحة محلية بسيطة بتكلم الـ Main عن طريق IPC
      contextIsolation: false
    }
  });
  securityWindow.loadFile(path.join(__dirname, 'pages/security.html'));
  securityWindow.webContents.on('did-finish-load', () => {
    securityWindow.webContents.send('security-data', access);
  });
  securityWindow.on('closed', () => {
    // إغلاق شاشة القفل = إغلاق التطبيق
    app.quit();
  });
}

/**
 * يعيد الفحص كل فترة (مع حماية السيرفر فقط):
 * لو الجهاز اتقفل من لوحة التحكم يقفل البرنامج، ولو اتفعّل يعيد تشغيله.
 */
function startSecurityMonitor(startedLocked) {
  if (!SecurityService.isCloudManaged() || securityTimer) return;

  let locked = startedLocked;
  let checking = false;
  securityTimer = setInterval(async () => {
    if (checking) return;
    checking = true;
    try {
      const access = await checkDeviceAccess();
      if (locked && access.status === 'ALLOWED') {
        app.relaunch();
        app.quit();
      } else if (!locked && access.status !== 'ALLOWED') {
        locked = true;
        console.warn('🚨 Device access revoked:', access.message);
        // افتح شاشة القفل الأول عشان التطبيق ما يقفلش لما الشباك الرئيسي يتمسح
        const openWindows = BrowserWindow.getAllWindows();
        showSecurityWindow(access);
        openWindows.forEach((window) => window.destroy());
        mainWindow = null;
      }
    } catch (error) {
      console.error('Security check failed:', error);
    } finally {
      checking = false;
    }
  }, SECURITY_CHECK_INTERVAL);
}

// App event handlers
app.whenReady().then(async () => {
  // ============================================================================
  // SECURITY CHECK - نظام الحماية
  // ============================================================================
  console.log('🔒 Checking security access...');
  const access = await checkDeviceAccess();
  console.log('🛡️ Security Status:', access.status, access.source || 'local');

  if (access.status !== 'ALLOWED') {
    showSecurityWindow(access);
    startSecurityMonitor(true);
    return; // ⛔ توقف هنا، لا تكمل تحميل التطبيق الرئيسي
  }

  console.log('✅ Access Granted for:', access.clientName);

  // ============================================================================
  // NORMAL APP STARTUP - بدء التطبيق العادي
  // ============================================================================

  // Create a splash window that shows a loading indicator
  splashWindow = new BrowserWindow({
    width: 400,
    height: 300,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  splashWindow.loadFile(path.join(__dirname, 'loading.html')).catch(() => { });

  // Start print server for thermal printing
  startPrintServer();

  // Connect to Database
  try {
    await connectDatabase();
    console.log('✅ Database connected successfully');

    // Run auto-migrations to ensure backward compatibility
    const { runAutoMigrations } = await import('./migrations/auto-migrate.js');
    await runAutoMigrations();
  } catch (error) {
    console.error('❌ Failed to connect to database:', error);
    dialog.showErrorBox(
      'Database Connection Error',
      `The application could not connect to the database.\n\nError: ${error.message}\n\nPlease contact support with this error message.`
    );
  }

  // Setup IPC Bridge (replaces backend HTTP server)
  try {
    const { setupIPCBridge } = await import('./ipc/bridge.js');
    await setupIPCBridge();
    console.log('✅ IPC Bridge initialized successfully');

    // Import seeders file to implicitly register models via its imports
    const seederModule = await import('./seeders.js');

    // Sync models to DB (safe — never drops tables or deletes data)
    await syncDatabase();

    // Run seeders to create default data (idempotent — safe to run every time)
    await seederModule.runSeeders();

    const fingerprintModule = await import('./fingerprint/fingerprintService.js');
    fingerprintServiceInstance = fingerprintModule.fingerprintService;
    await fingerprintServiceInstance.start();

    const { backupService } = await import('./services/backupService.js');
    backupService.startDailyBackups();
  } catch (error) {
    console.error('❌ Failed to initialize IPC Bridge:', error);
    dialog.showErrorBox('Initialization Error', 'Failed to start the application. Please check the logs.');
    app.quit();
    return;
  }

  // ============================================================================
  // GLOBAL CONTEXT MENU (Right-click Copy/Paste)
  // ============================================================================
  app.on('web-contents-created', (event, contents) => {
    contents.on('context-menu', (event, params) => {
      const { selectionText, isEditable } = params;
      const menuTemplate = [];

      if (isEditable) {
        menuTemplate.push({ role: 'cut', label: 'قص (Cut)' });
        menuTemplate.push({ role: 'copy', label: 'نسخ (Copy)' });
        menuTemplate.push({ role: 'paste', label: 'لصق (Paste)' });
      } else if (selectionText && selectionText.trim().length > 0) {
        menuTemplate.push({ role: 'copy', label: 'نسخ (Copy)' });
      }

      if (menuTemplate.length > 0 || isDev) {
        if (menuTemplate.length > 0) {
          menuTemplate.push({ type: 'separator' });
        }

        menuTemplate.push({ role: 'selectAll', label: 'تحديد الكل (Select All)' });

        if (isDev) {
          menuTemplate.push({ type: 'separator' });
          menuTemplate.push({
            label: 'Inspect Element',
            click: () => {
              contents.inspectElement(params.x, params.y);
            }
          });
        }

        const menu = Menu.buildFromTemplate(menuTemplate);
        menu.popup();
      }
    });
  });

  // Create the main window (splash will be closed inside createWindow's ready-to-show)
  createWindow();
  startSecurityMonitor(false);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && !securityWindow) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // Close print server
  if (printServer) {
    printServer.close();
    printServer = null;
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  if (fingerprintServiceInstance) {
    await fingerprintServiceInstance.stop();
  }
  // Close DB connection cleanly — prevents SQLITE_BUSY on next launch
  await closeDatabase();

  // Cleanup print server
  if (printServer) {
    printServer.close();
    printServer = null;
  }
});

// Auto-updater events
autoUpdater.on('checking-for-update', () => {
  console.log('Checking for updates...');
});

autoUpdater.on('update-available', (info) => {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Available',
    message: `A new version (${info.version}) is available. Do you want to download it now?`,
    buttons: ['Download', 'Later']
  }).then((result) => {
    if (result.response === 0) {
      autoUpdater.downloadUpdate();
    }
  });
});

autoUpdater.on('update-not-available', () => {
  console.log('App is up to date');
});

autoUpdater.on('download-progress', (progressObj) => {
  let message = `Download speed: ${progressObj.bytesPerSecond} - Downloaded ${progressObj.percent}%`;
  mainWindow.setProgressBar(progressObj.percent / 100);
  console.log(message);
});

autoUpdater.on('update-downloaded', () => {
  mainWindow.setProgressBar(-1);
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Ready',
    message: 'Update downloaded. The application will restart to install the update.',
    buttons: ['Restart Now', 'Later']
  }).then((result) => {
    if (result.response === 0) {
      autoUpdater.quitAndInstall(false, true);
    }
  });
});

autoUpdater.on('error', (err) => {
  console.error('Update error:', err);
});

// IPC Handlers
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

ipcMain.handle('app:is-dev', () => {
  return isDev;
});

ipcMain.handle('get-store-value', (event, key) => {
  return store.get(key);
});

ipcMain.handle('set-store-value', (event, key, value) => {
  store.set(key, value);
  return true;
});

ipcMain.handle('show-save-dialog', async (event, options) => {
  return await dialog.showSaveDialog(mainWindow, options);
});

ipcMain.handle('show-open-dialog', async (event, options) => {
  return await dialog.showOpenDialog(mainWindow, options);
});

// ============================================================================
// SILENT THERMAL PRINTING MODULE
// ============================================================================

/**
 * Print HTML content silently to thermal printer
 * FR-01: Silent Printing - No dialogs or popups
 * FR-03: Hidden Print Window
 * FR-04: HTML-Based Receipt Rendering
 * FR-05: Arabic & RTL Support
 */
ipcMain.handle('print-receipt', async (event, htmlContent, printerName = null) => {
  try {
    console.log('📄 Print request received');
    console.log('📏 HTML length:', htmlContent.length, 'characters');
    console.log('🖨️  Target printer:', printerName || 'Default');

    // Create hidden window for printing (FR-03)
    const printWindow = await createPrintWindow(htmlContent);

    // Get system printers
    const printers = await printWindow.webContents.getPrintersAsync();
    console.log('🖨️  Available printers:', printers.map(p => p.name).join(', '));

    // Determine target printer (FR-02: Default Printer Usage)
    const settingsService = await getSettingsService();
    const settings = await settingsService.getSettings().catch(() => null);
    const targetPrinter = resolveTargetPrinter(printers, printerName || settings?.defaultPrinter);

    if (!targetPrinter) {
      throw new Error('No printer available. Please connect a thermal printer.');
    }

    console.log('✅ Printing to:', targetPrinter);

    // FR-06: Thermal Paper Size (80mm)
    // FR-01: Silent Printing (silent: true, no preview)
    const printOptions = await createThermalPrintOptions(printWindow, targetPrinter);

    // Execute silent print
    return new Promise((resolve, reject) => {
      printWindow.webContents.print(printOptions, (success, failureReason) => {
        // Close hidden window after print attempt (FR-03)
        setTimeout(() => printWindow.close(), 100);

        if (success) {
          console.log('✅ Print job sent successfully');
          resolve({ success: true, printer: targetPrinter });
        } else {
          console.error('❌ Print failed:', failureReason);
          // FR-08: Error Handling - graceful failure
          reject(new Error(`Print failed: ${failureReason}`));
        }
      });
    });
  } catch (error) {
    console.error('❌ Print error:', error);
    throw error;
  }
});

/**
 * Create a hidden BrowserWindow for printing
 * FR-03: Hidden Print Window
 * FR-04: HTML-Based Receipt Rendering
 */
async function createThermalPrintOptions(printWindow, targetPrinter) {
  const contentHeightMicrons = await printWindow.webContents.executeJavaScript(`
    (() => {
      const body = document.body;
      const html = document.documentElement;
      const heightPx = Math.max(
        body?.scrollHeight || 0,
        body?.offsetHeight || 0,
        html?.clientHeight || 0,
        html?.scrollHeight || 0,
        html?.offsetHeight || 0
      );
      return Math.ceil(heightPx * 264.583) + 5000;
    })()
  `);

  return {
    silent: true,
    printBackground: true,
    deviceName: targetPrinter,
    margins: { marginType: 'none' },
    pageSize: {
      width: 80000,
      height: Math.max(50000, Math.min(contentHeightMicrons, 1000000))
    },
    landscape: false,
    color: false,
    scaleFactor: 100
  };
}

function createPrintWindow(htmlContent) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const printWindow = new BrowserWindow({
      show: false,                    // FR-03: Hidden window
      width: 302,                     // 80mm at 96dpi
      height: 600,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true
      }
    });

    const finish = () => {
      if (settled || printWindow.isDestroyed()) return;
      settled = true;
      console.log('📄 Print window loaded');
      resolve(printWindow);
    };

    printWindow.webContents.on('did-finish-load', () => {
      setTimeout(finish, 100);
    });

    printWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
      console.error('Failed to load print content:', errorDescription);
      settled = true;
      reject(new Error(errorDescription));
    });

    printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(normalizeThermalHtml(htmlContent))}`);

    // Safety timeout
    setTimeout(() => {
      finish();
    }, 2000);
  });
}

function normalizeThermalHtml(htmlContent) {
  return normalizeThermalPrintHtml(htmlContent, {
    defaultLang: 'en',
    defaultDir: 'ltr'
  });
}

/**
 * Get list of available printers
 * Helper function for printer configuration UI
 */
ipcMain.handle('get-printers', async () => {
  try {
    // Create temporary window to access printer API
    const tempWindow = new BrowserWindow({ show: false });
    const printers = await tempWindow.webContents.getPrintersAsync();
    tempWindow.close();

    return printers.map(p => ({
      name: p.name,
      displayName: p.displayName,
      description: p.description,
      status: p.status,
      isDefault: p.isDefault,
      options: p.options
    }));
  } catch (error) {
    console.error('Failed to get printers:', error);
    return [];
  }
});
