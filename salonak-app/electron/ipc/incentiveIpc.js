import { ipcMain } from 'electron';
import incentiveService from '../services/incentiveService.js';

export function registerIncentiveIpc() {
  ipcMain.handle('incentive:getByEmployee', async (event, employeeId, filters) => {
    return await incentiveService.getByEmployee(employeeId, filters);
  });

  ipcMain.handle('incentive:getMonthlySummary', async (event, employeeId, month) => {
    return await incentiveService.getMonthlySummary(employeeId, month);
  });

  ipcMain.handle('incentive:calculate', async (event, employeeId, month) => {
    return await incentiveService.calculate(employeeId, month);
  });

  ipcMain.handle('incentive:saveMonthly', async (event, employeeId, month) => {
    return await incentiveService.saveMonthly(employeeId, month);
  });

  ipcMain.handle('incentive:checkCommitment', async (event, employeeId, month) => {
    return await incentiveService.checkCommitment(employeeId, month);
  });

  ipcMain.handle('incentive:checkPeakDays', async (event, employeeId, month) => {
    return await incentiveService.checkPeakDays(employeeId, month);
  });

  ipcMain.handle('incentive:createManual', async (event, employeeId, month, amount, type, description) => {
    return await incentiveService.createManual(employeeId, month, amount, type, description);
  });

  ipcMain.handle('incentive:getAll', async (event, filters) => {
    return await incentiveService.getAll(filters);
  });

  ipcMain.handle('incentive:delete', async (event, incentiveId) => {
    return await incentiveService.delete(incentiveId);
  });

  ipcMain.handle('incentive:update', async (event, incentiveId, updates) => {
    return await incentiveService.update(incentiveId, updates);
  });
}
