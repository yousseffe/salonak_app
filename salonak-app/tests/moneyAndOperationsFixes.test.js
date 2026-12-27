import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

vi.mock('electron', () => ({
  app: { getPath: () => process.env.SALONAK_ATTENDANCE_TEST_DATA_DIR, isPackaged: false },
  ipcMain: { handle() {} },
}));

let context;
let models;
let attendance;
let invoices;
let expenses;
let salaryReports;
let backups;

const at = (day, hour, minute = 0) => new Date(2026, 7, day, hour, minute);

beforeAll(async () => {
  process.env.TZ = 'Africa/Cairo';
  const { createAttendanceTestContext } = await import('./helpers/attendanceTestDb.js');
  context = await createAttendanceTestContext();
  attendance = context.attendanceService;
  models = { ...context.models };
  for (const name of ['Account', 'AccountTransaction', 'Expense', 'Invoice', 'Customer', 'Product',
    'CommissionLog', 'EmployeeServiceCommission', 'EmployeeProductCommission', 'Settings']) {
    const module = await import(`../electron/models/${name}.js`);
    models[name] = module[name] || module.default;
  }
  invoices = (await import('../electron/services/invoiceService.js')).invoiceService;
  expenses = (await import('../electron/services/expenseService.js')).expenseService;
  const reports = await import('../electron/services/salaryReportService.js');
  salaryReports = reports.salaryReportService || reports.default;
  backups = (await import('../electron/services/backupService.js')).backupService;
});

beforeEach(() => context.reset());
afterAll(() => context?.close());

const employee = async () => {
  const { createTestEmployee } = await import('./helpers/attendanceTestDb.js');
  return createTestEmployee(models.Employee);
};
const account = (balance) => models.Account.create({ name: 'cash', type: 'cash', balance });

describe('local calendar days', () => {
  it('does not move the day back after midnight', async () => {
    const { toLocalDateString } = await import('../electron/utils/localDate.js');
    expect(toLocalDateString(new Date(2026, 11, 24, 0, 30))).toBe('2026-12-24');
    expect(toLocalDateString('2026-12-01')).toBe('2026-12-01');
  });

  it('covers exactly the chosen month in the commission report', async () => {
    const staff = await employee();
    for (const periodDate of ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01']) {
      await models.CommissionLog.create({
        employeeId: staff.id, invoiceId: staff.id, itemId: staff.id, itemType: 'service',
        itemName: periodDate, itemPrice: 100, commissionType: 'percentage', commissionValue: 10,
        commissionAmount: 10, period: 'monthly', periodDate,
      });
    }
    const report = await salaryReports.getMonthlyCommissionReport(staff.id, 2026, 12);
    expect(report.commissions.map((c) => c.itemName)).toEqual(['2026-12-01', '2026-12-31']);
  });
});

describe('fingerprint pairing', () => {
  it('ignores a second touch soon after arriving, then accepts the real departure', async () => {
    const staff = await employee();
    await attendance.processAttendanceEvent(staff.id, at(10, 11));
    const again = await attendance.processAttendanceEvent(staff.id, at(10, 11, 5));
    const leave = await attendance.processAttendanceEvent(staff.id, at(10, 21));
    expect(again).toMatchObject({ action: 'ignored', reason: 'too_soon_after_check_in' });
    expect(leave.action).toBe('check_out');
    expect(await models.Deduction.count()).toBe(0);
  });

  it('closes the open shift when leaving after midnight', async () => {
    const staff = await employee();
    await attendance.processAttendanceEvent(staff.id, at(10, 11));
    const leave = await attendance.processAttendanceEvent(staff.id, at(11, 0, 30));
    const nextDay = await attendance.processAttendanceEvent(staff.id, at(11, 11));
    expect(leave.action).toBe('check_out');
    expect(nextDay.action).toBe('check_in');
    expect(await models.Attendance.count()).toBe(2);
  });

  it('does not pair with a shift that was never closed the day before', async () => {
    const staff = await employee();
    await attendance.processAttendanceEvent(staff.id, at(10, 11));
    const next = await attendance.processAttendanceEvent(staff.id, at(11, 11));
    expect(next.action).toBe('check_in');
  });
});

describe('expenses', () => {
  const spend = (accountId, amount, extra = {}) => expenses.create({
    description: 't', category: 'other', date: new Date(), accountId, amount, ...extra,
  });

  it('rejects zero and negative amounts', async () => {
    const cash = await account(100);
    await expect(spend(cash.id, -50)).rejects.toThrow();
    await expect(spend(cash.id, 0)).rejects.toThrow();
    expect((await cash.reload()).balance).toBe(100);
  });

  it('needs confirmation before going below zero', async () => {
    const cash = await account(100);
    await expect(spend(cash.id, 500)).rejects.toMatchObject({ code: 'INSUFFICIENT_BALANCE' });
    expect(await models.Expense.count()).toBe(0);
    await spend(cash.id, 500, { allowOverdraft: true });
    expect((await cash.reload()).balance).toBe(-400);
  });

  it('counts the old amount as available when editing', async () => {
    const cash = await account(100);
    const expense = await spend(cash.id, 80);
    await expenses.update(expense.id, { amount: 100 });
    expect((await cash.reload()).balance).toBe(0);
    await expect(expenses.update(expense.id, { amount: 101 })).rejects.toThrow();
    expect((await cash.reload()).balance).toBe(0);
  });
});

describe('commission failure', () => {
  it('saves nothing when a commission cannot be calculated', async () => {
    const cash = await account(0);
    await expect(invoices.create({
      items: [{ type: 'service', name: 'cut', price: 100, quantity: 1, employeeId: '00000000-0000-4000-8000-000000000000' }],
      payment: { breakdown: [{ method: 'cash', amount: 100, accountId: cash.id }] },
    })).rejects.toThrow('تعذر حساب عمولة');
    expect(await models.Invoice.count()).toBe(0);
    expect((await cash.reload()).balance).toBe(0);
  });
});

describe('overdrawn accounts', () => {
  it('can still void a sale whose money was already spent, and be renamed', async () => {
    const cash = await account(0);
    const sale = await invoices.create({
      items: [{ type: 'service', name: 'cut', price: 100, quantity: 1 }],
      payment: { breakdown: [{ method: 'cash', amount: 100, accountId: cash.id }] },
    });
    await expenses.create({ description: 't', category: 'other', date: new Date(), accountId: cash.id, amount: 80 });
    await invoices.void(sale.id);
    expect((await cash.reload()).balance).toBe(-80);
    const { accountService } = await import('../electron/services/accountService.js');
    await accountService.updateWithBalanceAdjustment(cash.id, { name: 'safe', balance: -80 });
    expect((await cash.reload()).name).toBe('safe');
  });
});

describe('backups', () => {
  it('makes one checked copy a day and keeps the newest 14', async () => {
    const dir = backups.getAutoBackupDir();
    fs.mkdirSync(dir, { recursive: true });
    for (let day = 1; day <= 20; day += 1) {
      fs.writeFileSync(path.join(dir, `auto-2020-01-${String(day).padStart(2, '0')}.sqlite`), 'old');
    }
    const target = await backups.createDailyBackup();
    await backups.createDailyBackup();
    expect(fs.readdirSync(dir).filter((name) => name.startsWith('auto-'))).toHaveLength(14);
    await expect(backups.verifyBackupFile(target)).resolves.toBeUndefined();
  });

  it('refuses a file that is not a backup of this program', async () => {
    const junk = path.join(process.env.SALONAK_ATTENDANCE_TEST_DATA_DIR, 'junk.sqlite');
    fs.writeFileSync(junk, 'not a database');
    await expect(backups.verifyBackupFile(junk)).rejects.toThrow('مش نسخة احتياطية');
  });
});
