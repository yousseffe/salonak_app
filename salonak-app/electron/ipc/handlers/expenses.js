import { ipcMain } from 'electron';
import { successResponse, listResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { expenseService } from '../../services/expenseService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupExpenseHandlers() {
  ipcMain.handle('expenses:getAll', async (event, query = {}) => {
    try {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(query.limit || 10, 100);
      const skip = (page - 1) * limit;

      const [expenses, total] = await Promise.all([
        expenseService.getAll({
          skip,
          limit,
          startDate: query.startDate,
          endDate: query.endDate,
          category: query.category,
          minAmount: query.minAmount,
          maxAmount: query.maxAmount,
        }),
        expenseService.count(query),
      ]);

      return listResponse(expenses, page, limit, total);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('expenses:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Expense ID is required', 400);

      const expense = await expenseService.getById(id);
      if (!expense) throw new APIError('Expense not found', 404);

      return successResponse(expense);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('expenses:getSummary', async (event, query = {}) => {
    try {
      const summary = await expenseService.getSummary({
        startDate: query.startDate,
        endDate: query.endDate,
      });

      return successResponse(summary);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('expenses:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.description || data.amount === undefined || !data?.category) {
        throw new APIError('Description, amount, and category are required', 400);
      }

      const expense = await expenseService.create(data);
      await auditLogService.log({
        action: 'expenses.create',
        entityType: 'expense',
        entityId: expense.id,
        summary: `Created expense ${expense.description} amount=${expense.amount}`,
        afterData: expense,
        auditMeta,
      });

      return successResponse(expense, 'Expense created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('expenses:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Expense ID is required', 400);

      const before = await expenseService.getById(id);
      const expense = await expenseService.update(id, data);
      await auditLogService.log({
        action: 'expenses.update',
        entityType: 'expense',
        entityId: id,
        summary: `Updated expense ${expense.description || id}`,
        beforeData: before,
        afterData: expense,
        auditMeta,
      });

      return successResponse(expense, 'Expense updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('expenses:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Expense ID is required', 400);

      const before = await expenseService.getById(id);
      await expenseService.delete(id);
      await auditLogService.log({
        action: 'expenses.delete',
        entityType: 'expense',
        entityId: id,
        summary: `Deleted expense ${before?.description || id}`,
        beforeData: before,
        auditMeta,
      });

      return successResponse(null, 'Expense deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
