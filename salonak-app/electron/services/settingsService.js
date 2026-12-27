import { app, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { Settings } from '../models/Settings.js';
import { APIError } from '../ipc/utils/errorHandler.js';

class SettingsService {
  constructor() {
    this.cachedSettings = null;
  }

  /**
   * Get settings, creating default if not exists
   */
  async getSettings() {
    // Return cache if available (performance)
    // We don't cache indefinitely to allow for external updates if needed, 
    // but for a single-user desktop app, memory cache is fine. 
    // We'll invalidate on update.
    if (this.cachedSettings) {
      return this.cachedSettings;
    }

    let settings = await Settings.findOne();

    if (!settings) {
      settings = await Settings.create({});
    }

    // Auto-detect printer if not set
    if (!settings.defaultPrinter) {
      const printerName = await this._detectDefaultPrinter();
      if (printerName) {
        await settings.update({ defaultPrinter: printerName });
      }
    }

    this.cachedSettings = settings.get({ plain: true });
    return this.cachedSettings;
  }

  /**
   * Update settings
   */
  async updateSettings(data) {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({});
    }

    await settings.update(data);
    this.cachedSettings = settings.get({ plain: true });
    return this.cachedSettings;
  }

  /**
   * Handle logo file upload
   * Copies file to userData directory
   */
  async updateLogo(filePath) {
    if (!fs.existsSync(filePath)) {
      throw new APIError('File not found', 400);
    }

    const userDataPath = app.getPath('userData');
    const uploadsDir = path.join(userDataPath, 'uploads');
    
    // Ensure directory exists
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const ext = path.extname(filePath);
    const fileName = `shop-logo-${Date.now()}${ext}`;
    const destPath = path.join(uploadsDir, fileName);

    await fs.promises.copyFile(filePath, destPath);

    // Update settings with new path
    return this.updateSettings({ logoPath: destPath });
  }

  /**
   * Helper to detect printer
   */
  async _detectDefaultPrinter() {
    try {
      // Need a window to access printer API
      const windows = BrowserWindow.getAllWindows();
      const win = windows.length > 0 ? windows[0] : null;
      
      if (!win) return null; // Can't detect without window

      const printers = await win.webContents.getPrintersAsync();
      
      // 1. Look for default system printer
      const defaultPrinter = printers.find(p => p.isDefault);
      if (defaultPrinter) return defaultPrinter.name;

      // 2. Look for thermal printer by common names
      const thermalPrinter = printers.find(p => 
        p.name.toLowerCase().includes('xprint') || 
        p.name.toLowerCase().includes('thermal') ||
        p.name.toLowerCase().includes('pos') ||
        p.name.toLowerCase().includes('epson')
      );
      
      if (thermalPrinter) return thermalPrinter.name;
      
      // 3. Just take the first one
      return printers.length > 0 ? printers[0].name : null;
    } catch (error) {
      console.error('Error detecting printer:', error);
      return null;
    }
  }
}

export const settingsService = new SettingsService();
