import { ipcMain } from 'electron';
import { successResponse, listResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { employeeService } from '../../services/employeeService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupEmployeeHandlers() {
  ipcMain.handle('employees:getAll', async (event) => {
    try {
      const employees = await employeeService.getActive();
      return successResponse(employees);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('employees:getById', async (event, id) => {
    try {
      if (!id) throw new APIError('Employee ID is required', 400);
      const employee = await employeeService.getById(id);
      if (!employee) throw new APIError('Employee not found', 404);
      return successResponse(employee);
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('employees:create', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data.name) throw new APIError('Employee name is required', 400);
      const employee = await employeeService.create(data);
      await auditLogService.log({ action: 'employees.create', entityType: 'employee', entityId: employee.id, summary: `Created employee ${employee.name}`, afterData: employee, auditMeta });
      return successResponse(employee, 'Employee created successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('employees:update', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [payload] = withoutAuditMeta(args);
    const { id, data } = payload || {};
    try {
      if (!id) throw new APIError('Employee ID is required', 400);
      const before = await employeeService.getById(id);
      const employee = await employeeService.update(id, data);
      await auditLogService.log({ action: 'employees.update', entityType: 'employee', entityId: id, summary: `Updated employee ${employee.name || id}`, beforeData: before, afterData: employee, auditMeta });
      return successResponse(employee, 'Employee updated successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('employees:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
      if (!id) throw new APIError('Employee ID is required', 400);
      const before = await employeeService.getById(id);
      await employeeService.softDelete(id);
      await auditLogService.log({ action: 'employees.delete', entityType: 'employee', entityId: id, summary: `Deleted employee ${before?.name || id}`, beforeData: before, auditMeta });
      return successResponse(null, 'Employee deleted successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('employees:getPerformance', async (event, { employeeId, startDate, endDate }) => {
    try {
      if (!employeeId) throw new APIError('Employee ID is required', 400);
      const stats = await employeeService.getPerformanceStats(employeeId, startDate, endDate);
      return successResponse(stats);
    } catch (error) {
      return handleIPCError(error);
    }
  });
}
