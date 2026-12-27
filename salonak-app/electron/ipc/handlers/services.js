import { ipcMain } from 'electron';
import { successResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { servicesService } from '../../services/servicesService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupServicesHandlers() {
  ipcMain.handle('services:getAll', async (event, query) => {
    try {
      const services = await servicesService.getAll(query);
      return successResponse(services);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('services:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Service ID is required', 400);

      const service = await servicesService.getById(id);
      if (!service) throw new APIError('Service not found', 404);

      return successResponse(service);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('services:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.name || !data?.nameAr || data.price === undefined) {
        throw new APIError('Name, Arabic name, and price are required', 400);
      }

      // Map categoryId to category to match DB schema
      if (data.categoryId && !data.category) {
        data.category = data.categoryId;
      }
      
      console.log('Creating service with data:', JSON.stringify(data, null, 2));

      const service = await servicesService.create(data);
      await auditLogService.log({ action: 'services.create', entityType: 'service', entityId: service.id, summary: `Created service ${service.name}`, afterData: service, auditMeta });

      return successResponse(service, 'Service created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('services:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Service ID is required', 400);
      const before = await servicesService.getById(id);

      // Map categoryId to category to match DB schema
      if (data.categoryId && !data.category) {
        data.category = data.categoryId;
      }

      const service = await servicesService.update(id, data);
      await auditLogService.log({ action: 'services.update', entityType: 'service', entityId: id, summary: `Updated service ${service.name || id}`, beforeData: before, afterData: service, auditMeta });

      return successResponse(service, 'Service updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('services:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Service ID is required', 400);

      const before = await servicesService.getById(id);
      await servicesService.delete(id);
      await auditLogService.log({ action: 'services.delete', entityType: 'service', entityId: id, summary: `Deleted service ${before?.name || id}`, beforeData: before, auditMeta });

      return successResponse(null, 'Service deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
