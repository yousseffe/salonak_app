import { ipcMain } from 'electron';
import { successResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { categoryService } from '../../services/categoryService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupCategoryHandlers() {
  ipcMain.handle('categories:getAll', async (event) => {
    try {
      const categories = await categoryService.getAll();
      return successResponse(categories);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('categories:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Category ID is required', 400);

      const category = await categoryService.getById(id);
      if (!category) throw new APIError('Category not found', 404);

      return successResponse(category);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('categories:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.name || !data?.nameAr) {
        throw new APIError('Name and Arabic name are required', 400);
      }

      const category = await categoryService.create(data);
      await auditLogService.log({ action: 'categories.create', entityType: 'category', entityId: category.id, summary: `Created category ${category.name}`, afterData: category, auditMeta });

      return successResponse(category, 'Category created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('categories:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Category ID is required', 400);

      const before = await categoryService.getById(id);
      const category = await categoryService.update(id, data);
      await auditLogService.log({ action: 'categories.update', entityType: 'category', entityId: id, summary: `Updated category ${category.name || id}`, beforeData: before, afterData: category, auditMeta });

      return successResponse(category, 'Category updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('categories:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Category ID is required', 400);

      const before = await categoryService.getById(id);
      await categoryService.delete(id);
      await auditLogService.log({ action: 'categories.delete', entityType: 'category', entityId: id, summary: `Deleted category ${before?.name || id}`, beforeData: before, auditMeta });

      return successResponse(null, 'Category deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
