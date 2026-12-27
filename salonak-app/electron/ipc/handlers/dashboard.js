import { ipcMain } from 'electron';
import { successResponse } from '../utils/responseFormatter.js';
import { handleIPCError } from '../utils/errorHandler.js';
import { dashboardService } from '../../services/dashboardService.js';

export function setupDashboardHandlers() {
  ipcMain.handle('dashboard:getStats', async (event) => {
    try {
      const stats = await dashboardService.getStats();

      return successResponse(stats);
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
