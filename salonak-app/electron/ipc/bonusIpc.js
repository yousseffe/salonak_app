import { ipcMain } from 'electron';
import bonusService from '../services/bonusService.js';

export function setupBonusIpc() {
  
  // Get all bonus rules
  ipcMain.handle('bonus:get-rules', async () => {
    try {
      const rules = await bonusService.getRules();
      return { success: true, data: rules };
    } catch (error) {
      console.error('Error getting bonus rules:', error);
      return { success: false, message: error.message };
    }
  });

  // Get single rule
  ipcMain.handle('bonus:get-rule', async (event, id) => {
    try {
      const rule = await bonusService.getRule(id);
      return { success: true, data: rule };
    } catch (error) {
      console.error('Error getting bonus rule:', error);
      return { success: false, message: error.message };
    }
  });

  // Create rule
  ipcMain.handle('bonus:create-rule', async (event, data) => {
    try {
      const rule = await bonusService.createRule(data);
      return { success: true, data: rule };
    } catch (error) {
      console.error('Error creating bonus rule:', error);
      return { success: false, message: error.message };
    }
  });

  // Update rule
  ipcMain.handle('bonus:update-rule', async (event, id, data) => {
    try {
      const rule = await bonusService.updateRule(id, data);
      return { success: true, data: rule };
    } catch (error) {
      console.error('Error updating bonus rule:', error);
      return { success: false, message: error.message };
    }
  });

  // Delete rule
  ipcMain.handle('bonus:delete-rule', async (event, id) => {
    try {
      await bonusService.deleteRule(id);
      return { success: true };
    } catch (error) {
      console.error('Error deleting bonus rule:', error);
      return { success: false, message: error.message };
    }
  });

  // Calculate bonuses for employee (Test/Preview)
  ipcMain.handle('bonus:calculate-employee', async (event, employeeId, startDate, endDate) => {
    try {
      const bonuses = await bonusService.calculateEmployeeBonuses(employeeId, startDate, endDate);
      return { success: true, data: bonuses };
    } catch (error) {
      console.error('Error calculating employee bonuses:', error);
      return { success: false, message: error.message };
    }
  });

  console.log('✅ Bonus IPC handlers registered');
}
