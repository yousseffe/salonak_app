import { ipcMain } from 'electron';
import deductionService from '../services/deductionService.js';
import { auditLogService } from '../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from './utils/auditMeta.js';

function successResponse(data) {
  return { success: true, data };
}

function errorResponse(error) {
  const message = error?.message || String(error) || 'An error occurred';
  console.error('❌ Deduction IPC Error:', message);
  return { success: false, error: { message, code: 500 } };
}

export function registerDeductionIpc() {
  ipcMain.handle('deduction:getByEmployee', async (event, employeeId, filters) => {
    try {
      const data = await deductionService.getByEmployee(employeeId, filters);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  ipcMain.handle('deduction:getMonthlySummary', async (event, employeeId, month) => {
    try {
      const data = await deductionService.getMonthlySummary(employeeId, month);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  ipcMain.handle('deduction:createManual', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [employeeId, date, amount, reason, type, accountId] = withoutAuditMeta(args);
    try {
      console.log('💰 Creating manual deduction for employee:', employeeId, { date, amount, reason, type, accountId });
      const data = await deductionService.createManual(employeeId, date, amount, reason, type, accountId);
      await auditLogService.log({
        action: type === 'withdrawal' ? 'deductions.withdrawal' : 'deductions.createManual',
        entityType: 'deduction',
        entityId: data.id,
        summary: `Created ${type || 'deduction'} amount=${amount}`,
        afterData: data,
        metadata: { employeeId, accountId },
        auditMeta,
      });
      console.log('✅ Deduction created:', data);
      return successResponse(data);
    } catch (error) {
      console.error('❌ Failed to create deduction:', error);
      return errorResponse(error);
    }
  });

  ipcMain.handle('deduction:getAll', async (event, filters) => {
    try {
      const data = await deductionService.getAll(filters);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  ipcMain.handle('deduction:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [deductionId] = withoutAuditMeta(args);
    try {
      const result = await deductionService.delete(deductionId);
      await auditLogService.log({
        action: 'deductions.delete',
        entityType: 'deduction',
        entityId: deductionId,
        summary: `Deleted deduction ${deductionId}`,
        afterData: { success: result },
        auditMeta,
      });
      return successResponse({ success: result });
    } catch (error) {
      return errorResponse(error);
    }
  });

  ipcMain.handle('deduction:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [deductionId, updates] = withoutAuditMeta(args);
    try {
      const data = await deductionService.update(deductionId, updates);
      await auditLogService.log({
        action: 'deductions.update',
        entityType: 'deduction',
        entityId: deductionId,
        summary: `Updated deduction ${deductionId}`,
        afterData: data,
        auditMeta,
      });
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });
}
