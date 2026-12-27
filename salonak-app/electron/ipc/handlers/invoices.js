import { ipcMain } from 'electron';
import { successResponse, listResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { invoiceService } from '../../services/invoiceService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupInvoiceHandlers() {
  ipcMain.handle('invoices:getAll', async (event, query = {}) => {
    try {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(query.limit || 10, 100);
      const skip = (page - 1) * limit;

      const [invoices, total] = await Promise.all([
        invoiceService.getAll({
          skip,
          limit,
          startDate: query.startDate,
          endDate: query.endDate,
          customerId: query.customerId,
          paymentMethod: query.paymentMethod,
          minTotal: query.minTotal,
          maxTotal: query.maxTotal,
        }),
        invoiceService.count(query),
      ]);

      return listResponse(invoices, page, limit, total);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Invoice ID is required', 400);

      const invoice = await invoiceService.getById(id);
      if (!invoice) throw new APIError('Invoice not found', 404);

      return successResponse(invoice);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:getToday', async (event) => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const [invoices, total] = await Promise.all([
        invoiceService.getByDateRange(today, tomorrow),
        invoiceService.countByDateRange(today, tomorrow),
      ]);

      return listResponse(invoices, 1, 100, total);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:getSummary', async (event, query = {}) => {
    try {
      const summary = await invoiceService.getSummary({
        startDate: query.startDate,
        endDate: query.endDate,
      });

      return successResponse(summary);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.items || data.items.length === 0) {
        throw new APIError('Invoice must contain at least one item', 400);
      }

      const invoice = await invoiceService.create(data);
      await auditLogService.log({
        action: data?.isDraft ? 'invoices.createDraft' : 'invoices.create',
        entityType: 'invoice',
        entityId: invoice.id,
        summary: `Created invoice ${invoice.invoiceNumber} total=${invoice.total}`,
        afterData: invoice,
        metadata: { payment: invoice.payment, itemsCount: invoice.items?.length },
        auditMeta,
      });

      return successResponse(invoice, 'Invoice created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:void', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Invoice ID is required', 400);

      const before = await invoiceService.getById(id);
      const invoice = await invoiceService.void(id);
      await auditLogService.log({
        action: 'invoices.void',
        entityType: 'invoice',
        entityId: id,
        summary: `Voided invoice ${before?.invoiceNumber || id}`,
        beforeData: before,
        afterData: invoice,
        auditMeta,
      });

      return successResponse(invoice, 'Invoice voided successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:updateDate', async (event, id, date) => {
    try {
      if (!id || !date) {
        throw new APIError('Invoice ID and date are required', 400);
      }

      const invoice = await invoiceService.updateDate(id, new Date(date));

      return successResponse(invoice, 'Invoice date updated');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:updateNumber', async (event, id, number) => {
    try {
      if (!id || !number) throw new APIError('ID and Number required', 400);
      const invoice = await invoiceService.updateNumber(id, number);
      return successResponse(invoice, 'Invoice number updated');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:updateHeaderMeta', async (event, id, meta) => {
    try {
      if (!id) throw new APIError('ID required', 400);
      const invoice = await invoiceService.updateHeaderMeta(id, meta);
      return successResponse(invoice, 'Header metadata updated');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:getThermalHtml', async (event, id) => {
    try {
        if(!id) throw new APIError('ID required', 400);
        const html = await invoiceService.getThermalHtml(id);
        return successResponse({ html });
    } catch (error) {
        return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Invoice ID is required', 400);
      const before = await invoiceService.getById(id);
      const invoice = await invoiceService.update(id, data);
      await auditLogService.log({
        action: 'invoices.update',
        entityType: 'invoice',
        entityId: id,
        summary: `Updated invoice ${invoice.invoiceNumber || id} total=${invoice.total}`,
        beforeData: before,
        afterData: invoice,
        metadata: { payment: invoice.payment, itemsCount: invoice.items?.length },
        auditMeta,
      });
      return successResponse(invoice, 'Invoice updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('invoices:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Invoice ID is required', 400);
      const before = await invoiceService.getById(id);
      await invoiceService.delete(id);
      await auditLogService.log({
        action: 'invoices.delete',
        entityType: 'invoice',
        entityId: id,
        summary: `Deleted invoice ${before?.invoiceNumber || id}`,
        beforeData: before,
        auditMeta,
      });
      return successResponse(null, 'Invoice deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
