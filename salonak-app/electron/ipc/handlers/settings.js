import { ipcMain, dialog, BrowserWindow } from 'electron';
import { settingsService } from '../../services/settingsService.js';
import { handleIPCError } from '../utils/errorHandler.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupSettingsHandlers() {
  /**
   * Get all settings
   */
  ipcMain.handle('settings:get', async () => {
    try {
        const settings = await settingsService.getSettings();
        return { success: true, data: settings };
    } catch (error) {
        return handleIPCError(error);
    }
  });

  /**
   * Update settings
   */
  ipcMain.handle('settings:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
        const before = await settingsService.getSettings();
        const settings = await settingsService.updateSettings(data);
        await auditLogService.log({
          action: 'settings.update',
          entityType: 'settings',
          summary: 'Updated application settings',
          beforeData: before,
          afterData: settings,
          auditMeta,
        });
        return { success: true, data: settings };
    } catch (error) {
        return handleIPCError(error);
    }
  });

  /**
   * Upload logo via dialog
   */
  ipcMain.handle('settings:upload-logo', async () => {
    try {
      const window = BrowserWindow.getFocusedWindow();
      const result = await dialog.showOpenDialog(window, {
        properties: ['openFile'],
        filters: [{ name: 'Images', extensions: ['jpg', 'png', 'jpeg', 'webp'] }]
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, message: 'No file selected' };
      }

      const settings = await settingsService.updateLogo(result.filePaths[0]);
      return { success: true, data: settings };
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
