import { ipcMain } from 'electron';

let attendanceReportService;

// Lazy load service to avoid circular dependencies
const getService = async () => {
  if (!attendanceReportService) {
    attendanceReportService = (await import('../services/attendanceReportService.js')).default;
  }
  return attendanceReportService;
};

export function registerAttendanceReportIpc() {
  ipcMain.handle('attendanceReport:getEmployeeReport', async (event, employeeId, month) => {
    try {
      const service = await getService();
      return await service.getEmployeeReport(employeeId, month);
    } catch (error) {
      console.error('Error in getEmployeeReport:', error);
      throw error;
    }
  });

  ipcMain.handle('attendanceReport:getMonthlyCommitment', async (event, month) => {
    try {
      const service = await getService();
      return await service.getMonthlyCommitmentReport(month);
    } catch (error) {
      console.error('Error in getMonthlyCommitment:', error);
      throw error;
    }
  });

  ipcMain.handle('attendanceReport:getDeductions', async (event, startDate, endDate) => {
    try {
      const service = await getService();
      return await service.getDeductionsReport(startDate, endDate);
    } catch (error) {
      console.error('Error in getDeductions:', error);
      throw error;
    }
  });

  ipcMain.handle('attendanceReport:getOvertime', async (event, startDate, endDate) => {
    try {
      const service = await getService();
      return await service.getOvertimeReport(startDate, endDate);
    } catch (error) {
      console.error('Error in getOvertime:', error);
      throw error;
    }
  });

  ipcMain.handle('attendanceReport:getPeakDays', async (event, month) => {
    try {
      const service = await getService();
      return await service.getPeakDaysReport(month);
    } catch (error) {
      console.error('Error in getPeakDays:', error);
      throw error;
    }
  });
}
