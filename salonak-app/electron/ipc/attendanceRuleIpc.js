import { ipcMain } from 'electron';
import attendanceRuleService from '../services/attendanceRuleService.js';

export function registerAttendanceRuleIpc() {
  ipcMain.handle('attendanceRule:getAll', async () => {
    return await attendanceRuleService.getAll();
  });

  ipcMain.handle('attendanceRule:getAllDetailed', async () => {
    return await attendanceRuleService.getAllDetailed();
  });

  ipcMain.handle('attendanceRule:get', async (event, key) => {
    return await attendanceRuleService.get(key);
  });

  ipcMain.handle('attendanceRule:update', async (event, key, value, effectiveFrom, createdBy) => {
    return await attendanceRuleService.update(key, value, effectiveFrom, createdBy);
  });

  ipcMain.handle('attendanceRule:getHistory', async (event, key) => {
    return await attendanceRuleService.getHistory(key);
  });

  ipcMain.handle('attendanceRule:resetToDefault', async (event, key, createdBy) => {
    return await attendanceRuleService.resetToDefault(key, createdBy);
  });

  ipcMain.handle('attendanceRule:seedDefaults', async () => {
    return await attendanceRuleService.seedDefaults();
  });
}
