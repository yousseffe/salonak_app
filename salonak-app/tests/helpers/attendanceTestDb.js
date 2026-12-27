import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Creates an isolated SQLite database and loads the real attendance services.
 * The caller must mock Electron's app.getPath before invoking this helper.
 */
export async function createAttendanceTestContext() {
  const dataDirectory = mkdtempSync(join(tmpdir(), 'salonak-attendance-'));
  process.env.SALONAK_ATTENDANCE_TEST_DATA_DIR = dataDirectory;
  // Prevent connectDatabase from seeding the production initial.sqlite fixture.
  writeFileSync(join(dataDirectory, 'barber_system.sqlite'), '');

  const databaseModule = await import('../../electron/config/database.js');
  const sequelize = await databaseModule.connectDatabase();

  const models = {
    Employee: (await import('../../electron/models/Employee.js')).Employee,
    Attendance: (await import('../../electron/models/Attendance.js')).Attendance,
    AttendanceRule: (await import('../../electron/models/AttendanceRule.js')).AttendanceRule,
    MonthlyGraceBalance: (await import('../../electron/models/MonthlyGraceBalance.js')).MonthlyGraceBalance,
    Deduction: (await import('../../electron/models/Deduction.js')).Deduction,
    EmployeeHoliday: (await import('../../electron/models/EmployeeHoliday.js')).EmployeeHoliday,
    SalaryAdjustment: (await import('../../electron/models/SalaryAdjustment.js')).SalaryAdjustment,
    Incentive: (await import('../../electron/models/Incentive.js')).Incentive,
    ServiceExecution: (await import('../../electron/models/ServiceExecution.js')).ServiceExecution,
    FingerprintDevice: (await import('../../electron/models/FingerprintDevice.js')).FingerprintDevice,
    FingerprintEmployeeMapping: (await import('../../electron/models/FingerprintEmployeeMapping.js')).FingerprintEmployeeMapping,
    FingerprintEvent: (await import('../../electron/models/FingerprintEvent.js')).FingerprintEvent,
  };

  const attendanceService = (await import('../../electron/services/attendanceService.js')).default;
  const attendanceReportService = (await import('../../electron/services/attendanceReportService.js')).default;

  async function reset() {
    await sequelize.sync({ force: true });
  }

  async function close() {
    await databaseModule.closeDatabase();
    rmSync(dataDirectory, { recursive: true, force: true });
    delete process.env.SALONAK_ATTENDANCE_TEST_DATA_DIR;
  }

  await reset();

  return {
    sequelize,
    models,
    attendanceService,
    attendanceReportService,
    reset,
    close,
  };
}

export async function createTestEmployee(Employee, overrides = {}) {
  return Employee.create({
    name: 'موظف اختبار',
    shiftStart: '11:00:00',
    shiftEnd: '21:00:00',
    deductionFullDayValue: 600,
    deductionHalfDayValue: 300,
    fixedSalary: 6000,
    isActive: true,
    ...overrides,
  });
}
