const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // App version & Mode
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  isDev: () => ipcRenderer.invoke('app:is-dev'),
  
  // ========== DYNAMIC BACKEND API (RPC) ==========
  // This uses a safer approach for contextBridge
  api: {
    invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
    // Helper to keep the nested syntax working in the renderer: api.customers.getAll(...)
    // we'll rebuild this helpers on the renderer side in ipc-api.ts for maximum safety
  },
  
  // Store operations
  getStoreValue: (key) => ipcRenderer.invoke('get-store-value', key),
  setStoreValue: (key, value) => ipcRenderer.invoke('set-store-value', key, value),
  
  // Dialog operations
  showSaveDialog: (options) => ipcRenderer.invoke('show-save-dialog', options),
  showOpenDialog: (options) => ipcRenderer.invoke('show-open-dialog', options),
  
  // Thermal Printing APIs (Kept untouched for safety)
  printReceipt: (htmlContent, printerName = null) => ipcRenderer.invoke('print-receipt', htmlContent, printerName),
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  
  // Event listeners
  onOpenSettings: (callback) => {
    ipcRenderer.on('open-settings', callback);
  },
  
  // Platform info
  platform: process.platform,
  isElectron: true
});

// Log that preload script has been loaded
console.log('✅ Electron preload script loaded successfully');
