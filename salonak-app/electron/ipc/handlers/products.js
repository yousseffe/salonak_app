import { ipcMain } from 'electron';
import { successResponse, listResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { productService } from '../../services/productService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupProductHandlers() {
  ipcMain.handle('products:getAll', async (event, query = {}) => {
    try {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(query.limit || 10, 100);
      const skip = (page - 1) * limit;

      const [products, total] = await Promise.all([
        productService.getAll({
          skip,
          limit,
          search: query.search,
          category: query.category,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          inStock: query.inStock,
        }),
        productService.count(query),
      ]);

      return listResponse(products, page, limit, total);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('products:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Product ID is required', 400);

      const product = await productService.getById(id);
      if (!product) throw new APIError('Product not found', 404);

      return successResponse(product);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('products:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.name || data.price === undefined) {
        throw new APIError('Product name and price are required', 400);
      }

      const product = await productService.create(data);
      await auditLogService.log({ action: 'products.create', entityType: 'product', entityId: product.id, summary: `Created product ${product.name}`, afterData: product, auditMeta });

      return successResponse(product, 'Product created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('products:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Product ID is required', 400);

      const before = await productService.getById(id);
      const product = await productService.update(id, data);
      await auditLogService.log({ action: 'products.update', entityType: 'product', entityId: id, summary: `Updated product ${product.name || id}`, beforeData: before, afterData: product, auditMeta });

      return successResponse(product, 'Product updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('products:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Product ID is required', 400);

      const before = await productService.getById(id);
      await productService.delete(id);
      await auditLogService.log({ action: 'products.delete', entityType: 'product', entityId: id, summary: `Deleted product ${before?.name || id}`, beforeData: before, auditMeta });

      return successResponse(null, 'Product deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
