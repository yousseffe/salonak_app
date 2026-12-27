import { ipcMain } from 'electron';
import employeeHolidayService from '../services/employeeHolidayService.js';

/**
 * Helper to wrap responses in standard format
 */
function successResponse(data, message = 'Success') {
  return { success: true, data, message };
}

function errorResponse(error, code = 500) {
  const message = error?.message || String(error) || 'An error occurred';
  console.error('❌ EmployeeHoliday IPC Error:', message);
  return { success: false, error: { message, code } };
}

export function registerEmployeeHolidayIpc() {
  // جلب إجازات موظف
  ipcMain.handle('employeeHoliday:getByEmployee', async (event, employeeId, filters) => {
    try {
      const data = await employeeHolidayService.getByEmployee(employeeId, filters);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  // جلب أيام الأوف الأسبوعية
  ipcMain.handle('employeeHoliday:getWeeklyDaysOff', async (event, employeeId) => {
    try {
      const data = await employeeHolidayService.getWeeklyDaysOff(employeeId);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  // تعيين أيام الأوف الأسبوعية
  ipcMain.handle('employeeHoliday:setWeeklyDaysOff', async (event, employeeId, daysOfWeek) => {
    try {
      const data = await employeeHolidayService.setWeeklyDaysOff(employeeId, daysOfWeek);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  // إضافة إجازة
  ipcMain.handle('employeeHoliday:add', async (event, employeeId, data) => {
    try {
      console.log('📅 Adding holiday for employee:', employeeId, 'Data:', data);
      const holiday = await employeeHolidayService.addHoliday(employeeId, data);
      console.log('✅ Holiday added successfully:', holiday);
      return successResponse(holiday);
    } catch (error) {
      console.error('❌ Failed to add holiday:', error);
      return errorResponse(error);
    }
  });

  // حذف إجازة
  ipcMain.handle('employeeHoliday:delete', async (event, holidayId) => {
    try {
      const result = await employeeHolidayService.deleteHoliday(holidayId);
      return successResponse(result);
    } catch (error) {
      return errorResponse(error);
    }
  });

  // التحقق إذا كان اليوم إجازة
  ipcMain.handle('employeeHoliday:isHoliday', async (event, employeeId, date) => {
    try {
      const data = await employeeHolidayService.isHolidayForEmployee(employeeId, date);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  // ملخص شهري
  ipcMain.handle('employeeHoliday:getMonthlySummary', async (event, employeeId, month) => {
    try {
      const data = await employeeHolidayService.getMonthlySummary(employeeId, month);
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  // كل الموظفين مع إجازاتهم
  ipcMain.handle('employeeHoliday:getAllWithHolidays', async () => {
    try {
      const data = await employeeHolidayService.getAllEmployeesWithHolidays();
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });

  // إجازات اليوم لكل الموظفين
  ipcMain.handle('employeeHoliday:getTodayHolidays', async () => {
    try {
      const data = await employeeHolidayService.getTodayHolidays();
      return successResponse(data);
    } catch (error) {
      return errorResponse(error);
    }
  });
}
