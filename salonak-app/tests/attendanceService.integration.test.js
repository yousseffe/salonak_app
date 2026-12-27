import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getPath: () => process.env.SALONAK_ATTENDANCE_TEST_DATA_DIR,
  },
}));

let context;
let models;
let attendanceService;
let attendanceReportService;

const localTime = (year, monthIndex, day, hour, minute = 0) =>
  new Date(year, monthIndex, day, hour, minute, 0, 0);

beforeAll(async () => {
  const { createAttendanceTestContext } = await import('./helpers/attendanceTestDb.js');
  context = await createAttendanceTestContext();
  models = context.models;
  attendanceService = context.attendanceService;
  attendanceReportService = context.attendanceReportService;
});

beforeEach(async () => {
  vi.useFakeTimers();
  await context.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  if (context) await context.close();
});

async function employee(overrides = {}) {
  const { createTestEmployee } = await import('./helpers/attendanceTestDb.js');
  return createTestEmployee(models.Employee, overrides);
}

describe('AttendanceService real SQLite characterization', () => {
  it('processes external events using their original timestamp, not the current clock', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 12, 18, 0));

    const result = await attendanceService.processAttendanceEvent(
      staff.id,
      localTime(2026, 7, 10, 11, 5),
    );

    expect(result.action).toBe('check_in');
    expect(result.attendance.date).toBe('2026-08-10');
    expect(new Date(result.attendance.checkInTime).getTime())
      .toBe(localTime(2026, 7, 10, 11, 5).getTime());
  });

  it('alternates external events and ignores a third punch without duplicating effects', async () => {
    const staff = await employee();

    const first = await attendanceService.processAttendanceEvent(
      staff.id,
      localTime(2026, 7, 10, 11, 0),
    );
    const second = await attendanceService.processAttendanceEvent(
      staff.id,
      localTime(2026, 7, 10, 21, 30),
    );
    const third = await attendanceService.processAttendanceEvent(
      staff.id,
      localTime(2026, 7, 10, 21, 35),
    );

    expect(first.action).toBe('check_in');
    expect(second.action).toBe('check_out');
    expect(third).toMatchObject({ action: 'ignored', reason: 'attendance_already_closed' });
    expect(await models.Attendance.count()).toBe(1);
  });

  it('reconciles a replayed external event by exact timestamp', async () => {
    const staff = await employee();
    const timestamp = localTime(2026, 7, 10, 11, 0);

    await attendanceService.processAttendanceEvent(staff.id, timestamp);
    const replay = await attendanceService.processAttendanceEvent(staff.id, timestamp);

    expect(replay).toMatchObject({ action: 'check_in', replayed: true });
    expect(await models.Attendance.count()).toBe(1);
  });

  it('creates an on-time attendance without grace or deduction side effects', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 0));

    const result = await attendanceService.checkIn(staff.id);

    expect(result.attendance).toMatchObject({
      employeeId: staff.id,
      date: '2026-08-10',
      status: 'present',
      lateMinutes: 0,
      graceMinutesUsed: 0,
    });
    expect(result.deduction).toBeNull();
    expect(await models.Attendance.count()).toBe(1);
    expect(await models.Deduction.count()).toBe(0);
    expect(await models.MonthlyGraceBalance.count()).toBe(0);
  });

  it('uses monthly grace for a late arrival inside the daily threshold', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 20));

    const result = await attendanceService.checkIn(staff.id);
    const balance = await models.MonthlyGraceBalance.findOne({ where: { employeeId: staff.id } });

    expect(result.attendance.status).toBe('late');
    expect(result.lateMinutes).toBe(20);
    expect(result.graceMinutesUsed).toBe(20);
    expect(result.deduction).toBeNull();
    expect(balance.toJSON()).toMatchObject({
      month: '2026-08',
      totalMinutes: 120,
      usedMinutes: 20,
      remainingMinutes: 100,
    });
  });

  it('applies the real progressive deduction after the daily threshold', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 45));

    const result = await attendanceService.checkIn(staff.id);
    const deduction = await models.Deduction.findOne({ where: { employeeId: staff.id } });

    expect(result.attendance.status).toBe('late');
    expect(result.lateMinutes).toBe(45);
    expect(result.graceMinutesUsed).toBe(0);
    expect(result.deductionDetails).toMatchObject({ tier: 'progressive', effectiveMinutes: 88 });
    expect(Number(deduction.amount)).toBe(88);
    expect(deduction.attendanceId).toBe(result.attendance.id);
  });

  it('rejects a second check-in for the same employee work date', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 0));
    await attendanceService.checkIn(staff.id);

    await expect(attendanceService.checkIn(staff.id))
      .rejects.toThrow('الموظف سجل حضور بالفعل اليوم');
    expect(await models.Attendance.count()).toBe(1);
  });

  it('rejects checkout when the employee has no open attendance', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 21, 0));

    await expect(attendanceService.checkOut(staff.id))
      .rejects.toThrow('يجب تسجيل الحضور أولاً');
  });

  it('calculates checkout overtime from the employee shift end', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 0));
    await attendanceService.checkIn(staff.id);

    vi.setSystemTime(localTime(2026, 7, 10, 22, 15));
    const result = await attendanceService.checkOut(staff.id);

    expect(result.attendance.status).toBe('present');
    expect(result.overtimeMinutes).toBe(75);
    expect(result.earlyDepartureMinutes).toBe(0);
    expect(await models.Deduction.count()).toBe(0);
  });

  it('replaces a short working day with one half-day checkout deduction', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 0));
    await attendanceService.checkIn(staff.id);

    vi.setSystemTime(localTime(2026, 7, 10, 15, 0));
    const result = await attendanceService.checkOut(staff.id);
    const deductions = await models.Deduction.findAll({ where: { attendanceId: result.attendance.id } });

    expect(result.status).toBe('half-day');
    expect(result.earlyDepartureMinutes).toBe(360);
    expect(deductions).toHaveLength(1);
    expect(deductions[0].type).toBe('half-day');
    expect(Number(deductions[0].amount)).toBe(300);
  });

  it('assigns an after-midnight evening-shift punch to the previous work date', async () => {
    const staff = await employee({ shiftStart: '20:00:00', shiftEnd: '04:00:00' });
    vi.setSystemTime(localTime(2026, 7, 11, 0, 30));

    const result = await attendanceService.checkIn(staff.id);

    expect(result.attendance.date).toBe('2026-08-10');
    expect(result.lateMinutes).toBe(270);
    expect(result.attendance.status).toBe('absent');
  });

  it('creates holiday-work double-time salary adjustment for a weekly day off', async () => {
    const staff = await employee();
    const checkInAt = localTime(2026, 7, 9, 11, 0);
    await models.EmployeeHoliday.create({
      employeeId: staff.id,
      type: 'weekly',
      dayOfWeek: checkInAt.getDay(),
      isApproved: true,
    });
    vi.setSystemTime(checkInAt);
    const checkIn = await attendanceService.checkIn(staff.id);

    vi.setSystemTime(localTime(2026, 7, 9, 15, 0));
    const checkOut = await attendanceService.checkOut(staff.id);
    const adjustment = await models.SalaryAdjustment.findOne({ where: { employeeId: staff.id } });

    expect(checkIn.attendance.status).toBe('holiday_work');
    expect(checkOut.status).toBe('holiday_work');
    expect(checkOut.overtimeMinutes).toBe(480);
    expect(adjustment.toJSON()).toMatchObject({
      date: '2026-08-09',
      amount: 480,
      type: 'bonus',
    });
    // Current schema drops the service's isAutoCalculated input because the
    // SalaryAdjustment model does not define that column yet.
    expect(adjustment.toJSON()).not.toHaveProperty('isAutoCalculated');
  });

  it.each([
    ['sick', 'present'],
    ['unpaid', 'present'],
    // This is current behavior even though the service comment says only
    // weekly and official holidays should receive holiday-work treatment.
    ['vacation', 'holiday_work'],
    ['official', 'holiday_work'],
  ])('characterizes %s leave check-in as %s', async (type, expectedStatus) => {
    const staff = await employee();
    await models.EmployeeHoliday.create({
      employeeId: staff.id,
      type,
      startDate: '2026-08-10',
      endDate: '2026-08-10',
      isApproved: true,
    });
    vi.setSystemTime(localTime(2026, 7, 10, 11, 0));

    const result = await attendanceService.checkIn(staff.id);

    expect(result.attendance.status).toBe(expectedStatus);
  });

  it('calculates an explicit manual attendance through the existing recalculation path', async () => {
    const staff = await employee();

    const attendance = await attendanceService.createManualAttendance({
      employeeId: staff.id,
      date: '2026-08-10',
      checkInTime: localTime(2026, 7, 10, 11, 45),
      checkOutTime: localTime(2026, 7, 10, 22, 0),
    });
    const deduction = await models.Deduction.findOne({ where: { attendanceId: attendance.id } });

    expect(attendance.toJSON()).toMatchObject({
      lateMinutes: 45,
      overtimeMinutes: 60,
      status: 'late',
    });
    expect(Number(deduction.amount)).toBe(88);
    expect(attendance.toJSON()).not.toHaveProperty('type');
  });

  it('marks peak-day absence and creates the configured three-day deduction', async () => {
    const staff = await employee();

    const result = await attendanceService.markAbsent(staff.id, '2026-08-09');

    expect(result.attendance).toMatchObject({ status: 'absent', isPeakDay: true });
    expect(result.deduction).toMatchObject({ type: 'peak-absent', amount: 1800 });
  });

  it('creates a separate attendance after a completed previous work day', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 0));
    await attendanceService.checkIn(staff.id);
    vi.setSystemTime(localTime(2026, 7, 10, 22, 0));
    await attendanceService.checkOut(staff.id);

    vi.setSystemTime(localTime(2026, 7, 11, 11, 0));
    const nextDay = await attendanceService.checkIn(staff.id);

    expect(nextDay.attendance.date).toBe('2026-08-11');
    expect(await models.Attendance.count()).toBe(2);
  });

  it('characterizes the current behavior of closing the newest historical open record', async () => {
    const staff = await employee();
    const historical = await models.Attendance.create({
      employeeId: staff.id,
      date: '2026-08-08',
      checkInTime: localTime(2026, 7, 8, 11, 0),
      status: 'present',
    });
    vi.setSystemTime(localTime(2026, 7, 10, 22, 0));

    const result = await attendanceService.checkOut(staff.id);

    expect(result.attendance.id).toBe(historical.id);
    expect(new Date(result.attendance.checkOutTime).getTime())
      .toBe(localTime(2026, 7, 10, 22, 0).getTime());
  });

  it('rolls back grace and linked deductions when attendance is deleted', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 20));
    const result = await attendanceService.checkIn(staff.id);

    await attendanceService.deleteAttendance(result.attendance.id);
    const balance = await models.MonthlyGraceBalance.findOne({ where: { employeeId: staff.id } });

    expect(await models.Attendance.count()).toBe(0);
    expect(await models.Deduction.count()).toBe(0);
    expect(balance.toJSON()).toMatchObject({ usedMinutes: 0, remainingMinutes: 120 });
  });

  it('feeds canonical attendance values into the existing employee report', async () => {
    const staff = await employee();
    vi.setSystemTime(localTime(2026, 7, 10, 11, 20));
    await attendanceService.checkIn(staff.id);

    const report = await attendanceReportService.getEmployeeReport(staff.id, '2026-08');

    expect(report.attendance.summary).toMatchObject({
      totalDays: 1,
      lateDays: 1,
      totalLateMinutes: 20,
      totalGraceUsed: 20,
    });
    expect(report.graceBalance).toMatchObject({ usedMinutes: 20, remainingMinutes: 100 });
    expect(report.deductions.summary.totalAmount).toBe(0);
  });
});
