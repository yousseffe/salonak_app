import { ipcMain } from 'electron';
import { successResponse, listResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { customerService } from '../../services/customerService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupCustomerHandlers() {
  ipcMain.handle('customers:getAll', async (event, query = {}) => {
    try {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(query.limit || 10, 100); 
      const skip = (page - 1) * limit;

      const [customers, total] = await Promise.all([
        customerService.getAll({
          skip,
          limit,
          search: query.search,
          sortBy: query.sortBy || 'createdAt',
          sortOrder: query.sortOrder || 'desc',
          isActive: query.isActive,
        }),
        customerService.count(query),
      ]);

      return listResponse(customers, page, limit, total);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('customers:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Customer ID is required', 400);

      const customer = await customerService.getById(id);
      if (!customer) throw new APIError('Customer not found', 404);

      return successResponse(customer);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('customers:getByPhone', async (event, phone) => {
    try {
      if (!phone) throw new APIError('Phone number is required', 400);

      const customer = await customerService.getByPhone(phone);
      if (!customer) throw new APIError('Customer not found', 404);

      return successResponse(customer);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('customers:getTop', async (event, limit = 10) => {
    try {
      const customers = await customerService.getTop(limit);
      return successResponse(customers);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('customers:getUpcomingBirthdays', async (event, daysAhead = 7) => {
    try {
      const customers = await customerService.getUpcomingBirthdays(daysAhead);
      return successResponse(customers);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('customers:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.phone) throw new APIError('Phone number is required', 400);

      const customer = await customerService.create(data);
      await auditLogService.log({ action: 'customers.create', entityType: 'customer', entityId: customer.id, summary: `Created customer ${customer.name || customer.phone}`, afterData: customer, auditMeta });

      return successResponse(customer, 'Customer created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('customers:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Customer ID is required', 400);

      const before = await customerService.getById(id);
      const customer = await customerService.update(id, data);
      await auditLogService.log({ action: 'customers.update', entityType: 'customer', entityId: id, summary: `Updated customer ${customer.name || id}`, beforeData: before, afterData: customer, auditMeta });

      return successResponse(customer, 'Customer updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('customers:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Customer ID is required', 400);

      const before = await customerService.getById(id);
      await customerService.delete(id);
      await auditLogService.log({ action: 'customers.delete', entityType: 'customer', entityId: id, summary: `Deleted customer ${before?.name || id}`, beforeData: before, auditMeta });

      return successResponse(null, 'Customer deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
