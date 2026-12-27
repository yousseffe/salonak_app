import { toLocalDateString } from '../../utils/localDate.js';
import { ipcMain, dialog, BrowserWindow } from 'electron';
import { backupService } from '../../services/backupService.js';
import { handleIPCError } from '../utils/errorHandler.js';

export function setupBackupHandlers() {
  
  /**
   * Create Backup Handler
   * Opens Save Dialog -> calls service
   */
  ipcMain.handle('backup:create', async () => {
    try {
      const window = BrowserWindow.getFocusedWindow();
      const dateStr = toLocalDateString();
      
      const { filePath, canceled } = await dialog.showSaveDialog(window, {
        title: 'Save Backup',
        defaultPath: `backup-${dateStr}.sqlite`,
        filters: [
          { name: 'SQLite Database', extensions: ['sqlite', 'db'] }
        ]
      });

      if (canceled || !filePath) {
        return { success: false, message: 'Backup canceled' };
      }

      const result = await backupService.createBackup(filePath);
      return { success: true, ...result };
    } catch (error) {
      return handleIPCError(error);
    }
  });

  /**
   * Restore Backup Handler
   * Opens Open Dialog -> calls service
   * Note: Confirmation logic should happen in Frontend before calling this, 
   * but we can add a second check here if needed.
   */
  ipcMain.handle('backup:restore', async () => {
    try {
      const window = BrowserWindow.getFocusedWindow();
      
      const { filePaths, canceled } = await dialog.showOpenDialog(window, {
        title: 'Select Backup File',
        properties: ['openFile'],
        filters: [
          { name: 'SQLite Database', extensions: ['sqlite', 'db'] }
        ]
      });

      if (canceled || filePaths.length === 0) {
        return { success: false, message: 'Restore canceled' };
      }

      // Safety check dialog provided by Electron backend as a last line of defense
      const { response } = await dialog.showMessageBox(window, {
        type: 'warning',
        buttons: ['Cancel', 'Restore & Restart'],
        defaultId: 0,
        title: 'Confirm Restore',
        message: 'Are you sure you want to restore from this backup?',
        detail: 'Current data will be replaced properly. The application will restart immediately.',
        cancelId: 0
      });

      if (response === 0) {
        return { success: false, message: 'Restore canceled by user' };
      }

      await backupService.restoreBackup(filePaths[0]);
      // The app will restart, so this return might not reach frontend, which is fine
      return { success: true }; 
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
