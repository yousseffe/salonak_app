// Type definitions for Electron APIs exposed to renderer process
// This file provides TypeScript types for window.electronAPI

export interface ElectronAPI {
  // App version
  getAppVersion: () => Promise<string>;
  
  // Store operations  
  getStoreValue: (key: string) => Promise<any>;
  setStoreValue: (key: string, value: any) => Promise<boolean>;
  
  // Dialog operations
  showSaveDialog: (options: any) => Promise<any>;
  showOpenDialog: (options: any) => Promise<any>;
  
  // Thermal Printing APIs
  printReceipt: (htmlContent: string, printerName?: string | null) => Promise<{ success: boolean; printer: string }>;
  getPrinters: () => Promise<PrinterInfo[]>;
  
  // License APIs
  api: {
    invoke: (channel: string, ...args: any[]) => Promise<any>;
  };
  
  // Event listeners
  onOpenSettings: (callback: () => void) => void;
  
  // Platform info
  platform: string;
  isElectron: boolean;
}

export interface PrinterInfo {
  name: string;
  displayName: string;
  description: string;
  status: number;
  isDefault: boolean;
  options: Record<string, any>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
