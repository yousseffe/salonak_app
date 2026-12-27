import { ipcMain } from 'electron';
import { auditLogService } from '../services/auditLogService.js';

export function registerAuditLogIpc() {
  ipcMain.handle('auditLogs:getAll', async (event, filters = {}) => {
    const result = await auditLogService.getAll(filters);
    return {
      success: true,
      data: result.rows,
      meta: {
        page: 1,
        limit: Number(filters.limit) || 100,
        total: result.total,
        totalPages: 1,
      },
    };
  });

  ipcMain.handle('auditLogs:syncPending', async (event, endpoint) => {
    const result = await auditLogService.syncPending(endpoint);
    return { success: true, data: result };
  });
}
