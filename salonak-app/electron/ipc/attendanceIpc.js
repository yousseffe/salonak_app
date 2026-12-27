import { toLocalDateString } from '../utils/localDate.js';
import { ipcMain } from 'electron';
import attendanceService from '../services/attendanceService.js';
import { auditLogService } from '../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from './utils/auditMeta.js';

export function registerAttendanceIpc() {
  ipcMain.handle('attendance:checkIn', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [employeeId] = withoutAuditMeta(args);
    const result = await attendanceService.checkIn(employeeId);
    await auditLogService.log({
      action: 'attendance.checkIn',
      entityType: 'attendance',
      entityId: result.attendance?.id,
      summary: `Employee check-in ${employeeId}`,
      afterData: result,
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('attendance:checkOut', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [employeeId] = withoutAuditMeta(args);
    const result = await attendanceService.checkOut(employeeId);
    await auditLogService.log({
      action: 'attendance.checkOut',
      entityType: 'attendance',
      entityId: result.attendance?.id,
      summary: `Employee check-out ${employeeId}`,
      afterData: result,
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('attendance:getByEmployee', async (event, employeeId, filters) => {
    return await attendanceService.getByEmployee(employeeId, filters);
  });

  ipcMain.handle('attendance:getDaily', async (event, date) => {
    return await attendanceService.getDaily(date);
  });

  ipcMain.handle('attendance:getMonthlySummary', async (event, employeeId, month) => {
    return await attendanceService.getMonthlySummary(employeeId, month);
  });

  ipcMain.handle('attendance:getGraceBalance', async (event, employeeId, month) => {
    return await attendanceService.getGraceBalance(employeeId, month);
  });

  ipcMain.handle('attendance:markAbsent', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [employeeId, date, reason, deductionAmount] = withoutAuditMeta(args);
    const result = await attendanceService.markAbsent(employeeId, date, reason, deductionAmount);
    await auditLogService.log({
      action: 'attendance.markAbsent',
      entityType: 'attendance',
      entityId: result.attendance?.id,
      summary: `Marked employee absent ${employeeId} on ${date}`,
      afterData: result,
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('attendance:getToday', async () => {
    return toLocalDateString();
  });

  ipcMain.handle('attendance:getCurrentMonth', async () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  ipcMain.handle('attendance:isPeakDay', async (event, date) => {
    return await attendanceService.isPeakDay(date);
  });

  ipcMain.handle('attendance:getTodayStatus', async () => {
    return await attendanceService.getTodayStatus();
  });

  ipcMain.handle('attendance:createManualAttendance', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    const result = await attendanceService.createManualAttendance(data);
    await auditLogService.log({
      action: 'attendance.createManual',
      entityType: 'attendance',
      entityId: result.id,
      summary: `Created manual attendance for ${data?.employeeId} on ${data?.date}`,
      afterData: result.toJSON ? result.toJSON() : result,
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('attendance:updateAttendance', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [attendanceId, updates, adminId] = withoutAuditMeta(args);
    const result = await attendanceService.updateAttendance(attendanceId, updates, adminId);
    await auditLogService.log({
      action: 'attendance.update',
      entityType: 'attendance',
      entityId: attendanceId,
      summary: `Updated attendance ${attendanceId}`,
      afterData: result,
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('attendance:delete', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [attendanceId] = withoutAuditMeta(args);
    const result = await attendanceService.deleteAttendance(attendanceId);
    await auditLogService.log({
      action: 'attendance.delete',
      entityType: 'attendance',
      entityId: attendanceId,
      summary: `Deleted attendance ${attendanceId}`,
      afterData: { success: result },
      auditMeta,
    });
    return result;
  });
}
