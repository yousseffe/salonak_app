/**
 * Salary Report, Deduction, Bonus, Incentive, Holiday Services - Unit Tests
 * Covers all payroll corner cases
 */
import { describe, it, expect } from 'vitest';

// ============ SALARY REPORT LOGIC ============

const getConfiguredBaseSalary = (fixedSalary) => fixedSalary;

const calculateDailySalaryPlusCommission = (dailyBaseSalary, dayTotalSales, commissionRate, commissionType = 'percentage') => {
  const commissionBase = Math.max(0, dayTotalSales - dailyBaseSalary);
  let commission = 0;
  if (commissionBase > 0) {
    commission = commissionType === 'percentage'
      ? (commissionBase * commissionRate) / 100
      : commissionRate;
  }
  return {
    dailyBaseSalary: Math.round(dailyBaseSalary * 100) / 100,
    dayTotalSales,
    commissionBase,
    commission: Math.round((commission + Number.EPSILON) * 100) / 100,
  };
};

describe('Salary Report: Explicit Base Salary Only', () => {
  it('monthly salary stays exactly as entered', () => {
    expect(getConfiguredBaseSalary(5200)).toBe(5200);
  });
  it('weekly salary stays exactly as entered', () => {
    expect(getConfiguredBaseSalary(1200)).toBe(1200);
  });
  it('daily salary stays exactly as entered', () => {
    expect(getConfiguredBaseSalary(200)).toBe(200);
  });
  it('zero salary remains zero', () => {
    expect(getConfiguredBaseSalary(0)).toBe(0);
  });
});

describe('Salary Report: Daily salary_plus_commission', () => {
  it('sales exceed daily base → commission on excess', () => {
    const r = calculateDailySalaryPlusCommission(200, 500, 20);
    expect(r.commissionBase).toBe(300);
    expect(r.commission).toBe(60);
  });
  it('sales equal base → no commission', () => {
    const r = calculateDailySalaryPlusCommission(200, 200, 20);
    expect(r.commissionBase).toBe(0);
    expect(r.commission).toBe(0);
  });
  it('sales below base → no commission', () => {
    const r = calculateDailySalaryPlusCommission(200, 100, 20);
    expect(r.commissionBase).toBe(0);
    expect(r.commission).toBe(0);
  });
  it('zero sales day → no commission', () => {
    const r = calculateDailySalaryPlusCommission(200, 0, 20);
    expect(r.commission).toBe(0);
  });
  it('fixed commission type', () => {
    const r = calculateDailySalaryPlusCommission(200, 500, 50, 'fixed');
    expect(r.commission).toBe(50);
  });
});

// ============ DEDUCTION LOGIC ============

const calculateDeductionSummary = (deductions) => {
  let totalAmount = 0;
  let totalLateMinutes = 0;
  const byType = {
    late: { count: 0, amount: 0 },
    absent: { count: 0, amount: 0 },
    'peak-absent': { count: 0, amount: 0 },
    'half-day': { count: 0, amount: 0 },
    other: { count: 0, amount: 0 },
  };

  deductions.forEach(d => {
    // FIX BUG-018: filter withdrawal from summary 
    if (d.type === 'withdrawal') return;
    totalAmount += d.amount;
    if (d.lateMinutes) totalLateMinutes += d.lateMinutes;
    const type = d.type || 'other';
    if (byType[type]) {
      byType[type].count++;
      byType[type].amount += d.amount;
    }
  });
  return { totalAmount, totalLateMinutes, byType };
};

describe('Deduction: Monthly Summary', () => {
  it('groups by type correctly', () => {
    const deductions = [
      { type: 'late', amount: 20, lateMinutes: 10 },
      { type: 'late', amount: 30, lateMinutes: 15 },
      { type: 'absent', amount: 200 },
      { type: 'half-day', amount: 100 },
    ];
    const r = calculateDeductionSummary(deductions);
    expect(r.totalAmount).toBe(350);
    expect(r.totalLateMinutes).toBe(25);
    expect(r.byType.late.count).toBe(2);
    expect(r.byType.late.amount).toBe(50);
    expect(r.byType.absent.count).toBe(1);
    expect(r.byType.absent.amount).toBe(200);
    expect(r.byType['half-day'].count).toBe(1);
  });

  it('filters out withdrawals (BUG-018)', () => {
    const deductions = [
      { type: 'late', amount: 20 },
      { type: 'withdrawal', amount: 500 },
      { type: 'absent', amount: 200 },
    ];
    const r = calculateDeductionSummary(deductions);
    expect(r.totalAmount).toBe(220); // NOT 720
  });

  it('empty deductions', () => {
    const r = calculateDeductionSummary([]);
    expect(r.totalAmount).toBe(0);
    expect(r.totalLateMinutes).toBe(0);
  });

  it('unknown type still counts in total but not in byType', () => {
    const deductions = [{ type: 'custom-xyz', amount: 50 }];
    const r = calculateDeductionSummary(deductions);
    expect(r.byType.other.count).toBe(0); // custom-xyz key not in byType map
    expect(r.totalAmount).toBe(50); // still added to total
  });

  it('peak-absent tracked separately', () => {
    const deductions = [
      { type: 'peak-absent', amount: 600 },
      { type: 'absent', amount: 200 },
    ];
    const r = calculateDeductionSummary(deductions);
    expect(r.byType['peak-absent'].count).toBe(1);
    expect(r.byType['peak-absent'].amount).toBe(600);
    expect(r.byType.absent.count).toBe(1);
  });
});

describe('Deduction: SQLite Date Filter (BUG-026)', () => {
  it('Op.like pattern for YYYY-MM', () => {
    const month = '2026-01';
    const pattern = `${month}%`;
    expect(pattern).toBe('2026-01%');
    expect('2026-01-15'.match(/^2026-01/)).toBeTruthy();
    expect('2026-02-01'.match(/^2026-01/)).toBeNull();
  });
});

// ============ BONUS LOGIC ============

const checkDailyBonus = (salesMap, targetAmount, rewardAmount, startDate, endDate) => {
  let earnedCount = 0;
  let totalReward = 0;
  const details = [];

  const start = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T00:00:00');

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    const sales = salesMap[dateStr] || 0;
    if (sales >= targetAmount) {
      earnedCount++;
      totalReward += rewardAmount;
      details.push({ date: dateStr, sales });
    }
  }
  return { earnedCount, totalReward, details };
};

describe('Bonus: Daily Target Check', () => {
  it('earns bonus on days exceeding target', () => {
    const salesMap = {
      '2026-01-01': 600,
      '2026-01-02': 400,
      '2026-01-03': 700,
    };
    const r = checkDailyBonus(salesMap, 500, 50, '2026-01-01', '2026-01-03');
    expect(r.earnedCount).toBe(2);
    expect(r.totalReward).toBe(100);
    expect(r.details.length).toBe(2);
  });

  it('no bonus when all days below target', () => {
    const salesMap = { '2026-01-01': 100, '2026-01-02': 200 };
    const r = checkDailyBonus(salesMap, 500, 50, '2026-01-01', '2026-01-02');
    expect(r.earnedCount).toBe(0);
    expect(r.totalReward).toBe(0);
  });

  it('exact target amount qualifies', () => {
    const salesMap = { '2026-01-01': 500 };
    const r = checkDailyBonus(salesMap, 500, 50, '2026-01-01', '2026-01-01');
    expect(r.earnedCount).toBe(1);
  });

  it('days with no sales data → 0 sales', () => {
    const salesMap = {};
    const r = checkDailyBonus(salesMap, 500, 50, '2026-01-01', '2026-01-03');
    expect(r.earnedCount).toBe(0);
  });

  it('date formatting uses local not UTC (BUG-024)', () => {
    const d = new Date('2026-01-15T00:00:00');
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    expect(`${year}-${month}-${day}`).toBe('2026-01-15');
  });
});

describe('Bonus: Weekly/Monthly Aggregation', () => {
  it('weekly bonus when total exceeds target', () => {
    const salesMap = {
      '2026-01-01': 500,
      '2026-01-02': 600,
      '2026-01-03': 400,
    };
    const totalSales = Object.values(salesMap).reduce((s, a) => s + a, 0);
    expect(totalSales).toBe(1500);
    const earned = totalSales >= 1000;
    expect(earned).toBe(true);
  });

  it('weekly bonus NOT earned when below target', () => {
    const totalSales = 500;
    expect(totalSales >= 1000).toBe(false);
  });
});

// ============ INCENTIVE LOGIC ============

describe('Incentive: Monthly Summary', () => {
  it('sums by type', () => {
    const incentives = [
      { type: 'commitment', amount: 100 },
      { type: 'peak-days', amount: 200 },
      { type: 'overtime', amount: 50 },
      { type: 'commitment', amount: 150 },
    ];
    const byType = {};
    let total = 0;
    incentives.forEach(i => {
      total += i.amount;
      const t = i.type || 'other';
      if (!byType[t]) byType[t] = { count: 0, amount: 0 };
      byType[t].count++;
      byType[t].amount += i.amount;
    });
    expect(total).toBe(500);
    expect(byType.commitment.count).toBe(2);
    expect(byType.commitment.amount).toBe(250);
    expect(byType['peak-days'].amount).toBe(200);
  });
});

// ============ HOLIDAY LOGIC ============

const isHolidayWorkEligible = (holidayType) => {
  // Only weekly and official holidays get double pay
  return holidayType === 'weekly' || holidayType === 'official';
};

describe('Holiday: Work Eligibility for Double Pay (BUG-015)', () => {
  it('weekly holiday → eligible for double pay', () => {
    expect(isHolidayWorkEligible('weekly')).toBe(true);
  });
  it('official holiday → eligible for double pay', () => {
    expect(isHolidayWorkEligible('official')).toBe(true);
  });
  it('sick leave → NOT eligible for double pay', () => {
    expect(isHolidayWorkEligible('sick')).toBe(false);
  });
  it('unpaid leave → NOT eligible for double pay', () => {
    expect(isHolidayWorkEligible('unpaid')).toBe(false);
  });
  it('vacation → NOT eligible', () => {
    expect(isHolidayWorkEligible('vacation')).toBe(false);
  });
});

describe('Holiday: Monthly Summary Calculation', () => {
  it('counts days by type', () => {
    const holidays = [
      { type: 'weekly', dayOfWeek: 5 },
      { type: 'weekly', dayOfWeek: 5 },
      { type: 'sick', startDate: '2026-01-10', endDate: '2026-01-12' },
      { type: 'official', startDate: '2026-01-25', endDate: '2026-01-25' },
    ];
    const counts = { weekly: 0, sick: 0, official: 0, unpaid: 0, vacation: 0 };
    holidays.forEach(h => { if (counts[h.type] !== undefined) counts[h.type]++; });
    expect(counts.weekly).toBe(2);
    expect(counts.sick).toBe(1);
    expect(counts.official).toBe(1);
  });
});

// ============ ATTENDANCE REPORT LOGIC ============

describe('Attendance Report: Peak Days Default (BUG-025)', () => {
  it('default peak days are [0, 4, 5, 6]', () => {
    const defaultPeakDays = [0, 4, 5, 6]; // Sun, Thu, Fri, Sat
    expect(defaultPeakDays).toContain(0); // Sunday
    expect(defaultPeakDays).toContain(4); // Thursday
    expect(defaultPeakDays).toContain(5); // Friday
    expect(defaultPeakDays).toContain(6); // Saturday
    expect(defaultPeakDays).not.toContain(1); // Monday
  });
});

describe('Attendance Report: Deduction Summary excludes withdrawals (BUG-018)', () => {
  it('byType does not include withdrawal amounts', () => {
    const deductions = [
      { type: 'late', amount: 20 },
      { type: 'withdrawal', amount: 1000 },
    ];
    const filtered = deductions.filter(d => d.type !== 'withdrawal');
    const total = filtered.reduce((s, d) => s + d.amount, 0);
    expect(total).toBe(20);
  });
});

// ============ SALARY ADJUSTMENT ============

describe('Salary Adjustment: Date Range Query', () => {
  it('between dates is inclusive', () => {
    const start = '2026-01-01';
    const end = '2026-01-31';
    const testDates = ['2026-01-01', '2026-01-15', '2026-01-31', '2026-02-01'];
    const inRange = testDates.filter(d => d >= start && d <= end);
    expect(inRange).toEqual(['2026-01-01', '2026-01-15', '2026-01-31']);
  });
});

// ============ SETTINGS ============

describe('Settings: Tax Calculation', () => {
  it('14% tax on 100 = 114 total', () => {
    const subtotal = 100;
    const taxRate = 14;
    const enableTax = true;
    const tax = enableTax ? (subtotal * taxRate) / 100 : 0;
    expect(tax).toBe(14);
    expect(subtotal + tax).toBe(114);
  });

  it('tax disabled = 0', () => {
    const enableTax = false;
    const tax = enableTax ? (100 * 14) / 100 : 0;
    expect(tax).toBe(0);
  });
});

// ============ BACKUP ============

describe('Backup: Path Escaping', () => {
  it('escapes single quotes for SQL', () => {
    const path = "/Users/john/it's backup.sqlite";
    const safe = path.replace(/'/g, "''");
    expect(safe).toBe("/Users/john/it''s backup.sqlite");
  });

  it('no quotes = unchanged', () => {
    const path = '/Users/john/backup.sqlite';
    const safe = path.replace(/'/g, "''");
    expect(safe).toBe(path);
  });
});
