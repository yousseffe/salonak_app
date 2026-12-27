/**
 * Salary Report IPC Handlers
 * 
 * Handles IPC communication for salary report operations
 */

import { ipcMain } from 'electron';
import salaryReportService from '../services/salaryReportService.js';

export function setupSalaryReportIpc() {
  // Get daily commission report
  ipcMain.handle('salary:get-daily-report', async (event, employeeId, date) => {
    try {
      const report = await salaryReportService.getDailyCommissionReport(employeeId, date);
      return { success: true, data: report };
    } catch (error) {
      console.error('Error getting daily report:', error);
      return { success: false, error: error.message };
    }
  });
  
  // Get monthly commission report
  ipcMain.handle('salary:get-monthly-report', async (event, employeeId, year, month) => {
    try {
      const report = await salaryReportService.getMonthlyCommissionReport(employeeId, year, month);
      return { success: true, data: report };
    } catch (error) {
      console.error('Error getting monthly report:', error);
      return { success: false, error: error.message };
    }
  });
  
  // Calculate monthly salary
  ipcMain.handle('salary:calculate-monthly', async (event, employeeId, year, month) => {
    try {
      const salary = await salaryReportService.calculateMonthlySalary(employeeId, year, month);
      return { success: true, data: salary };
    } catch (error) {
      console.error('Error calculating monthly salary:', error);
      return { success: false, error: error.message };
    }
  });
  
  // Get all employees' salaries for a month
  ipcMain.handle('salary:get-all-monthly', async (event, year, month) => {
    try {
      const salaries = await salaryReportService.getAllMonthlySalaries(year, month);
      return { success: true, data: salaries };
    } catch (error) {
      console.error('Error getting all monthly salaries:', error);
      return { success: false, error: error.message };
    }
  });
  
  // Get employee summary by period (daily/weekly/monthly)
  ipcMain.handle('salary:get-employee-summary', async (event, employeeId, period, date, endDate = null) => {
    try {
      const summary = await salaryReportService.getEmployeeSummary(employeeId, period, date, endDate);
      return { success: true, data: summary };
    } catch (error) {
      console.error('Error getting employee summary:', error);
      return { success: false, error: error.message };
    }
  });
  
  console.log('✅ Salary report IPC handlers registered');
}

export default setupSalaryReportIpc;
