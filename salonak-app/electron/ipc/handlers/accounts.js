import { ipcMain } from 'electron';
import { successResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { accountService } from '../../services/accountService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupAccountHandlers() {
  ipcMain.handle('accounts:getAll', async (event) => {
    try {
      const accounts = await accountService.getAll();
      return successResponse(accounts);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('accounts:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Account ID is required', 400);

      const account = await accountService.getById(id);
      if (!account) throw new APIError('Account not found', 404);

      return successResponse(account);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('accounts:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.name || !data?.type) {
        throw new APIError('Account name and type are required', 400);
      }

      if (data.balance !== undefined && (!Number.isFinite(Number(data.balance)) || Number(data.balance) < 0)) {
        throw new APIError('Account balance must be a positive number or zero', 400);
      }

      const account = await accountService.create(data);
      await auditLogService.log({
        action: 'accounts.create',
        entityType: 'account',
        entityId: account.id,
        summary: `Created account ${account.name}`,
        afterData: account,
        auditMeta,
      });

      return successResponse(account, 'Account created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('accounts:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Account ID is required', 400);

      const before = await accountService.getById(id);
      if (!before) throw new APIError('Account not found', 404);


      const account = await accountService.updateWithBalanceAdjustment(id, data || {});
      await auditLogService.log({
        action: 'accounts.update',
        entityType: 'account',
        entityId: id,
        summary: `Updated account ${account?.name || id}`,
        beforeData: before,
        afterData: account,
        metadata: data?.balance !== undefined ? {
          balanceAdjusted: Number(before.balance) !== Number(account.balance),
          balanceBefore: Number(before.balance),
          balanceAfter: Number(account.balance),
        } : undefined,
        auditMeta,
      });

      return successResponse(account, 'Account updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('accounts:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Account ID is required', 400);

      const before = await accountService.getById(id);
      await accountService.delete(id);
      await auditLogService.log({
        action: 'accounts.delete',
        entityType: 'account',
        entityId: id,
        summary: `Deleted account ${before?.name || id}`,
        beforeData: before,
        auditMeta,
      });

      return successResponse(null, 'Account deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('accounts:getTransactions', async (event, id, filters) => {
    try {
      if (!id) throw new APIError('Account ID is required', 400);

      const transactions = await accountService.getTransactions(id, filters);

      return successResponse(transactions);
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
