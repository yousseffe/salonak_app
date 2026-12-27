
import { ipcMain } from 'electron';
import SalaryAdjustmentService from '../services/salaryAdjustmentService.js';

export const registerSalaryAdjustmentHandlers = () => {
  ipcMain.handle('salary-adjustment:create', async (_, data) => {
    return await SalaryAdjustmentService.create(data);
  });

  ipcMain.handle('salary-adjustment:get-by-date', async (_, employeeId, date) => {
    return await SalaryAdjustmentService.getByEmployeeAndDate(employeeId, date);
  });

  ipcMain.handle('salary-adjustment:get-by-range', async (_, employeeId, startDate, endDate) => {
      return await SalaryAdjustmentService.getByEmployeeAndRange(employeeId, startDate, endDate);
  });

  ipcMain.handle('salary-adjustment:delete', async (_, id) => {
    return await SalaryAdjustmentService.delete(id);
  });

  ipcMain.handle('salary-adjustment:update', async (_, id, data) => {
      return await SalaryAdjustmentService.update(id, data);
  });
};
