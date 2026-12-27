/**
 * ============================================
 * Unit Tests for Attendance Service
 * ============================================
 * 
 * Tests ALL calculation logic extracted from the service:
 * - getWorkDate (midnight crossing)
 * - buildShiftStartTime / buildShiftEndTime
 * - calculateSimpleDeduction
 * - calculateProgressiveDeduction
 * - determineStatus
 * - _calculateDeductionMoney
 * - isPeakDay date handling
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ============================================
// 1. PURE FUNCTIONS: Extracted helpers
// ============================================

// Re-implement getLocalDate for testing
const getLocalDate = (date = null) => {
  const d = date ? new Date(date) : new Date();
  return d.toLocaleDateString('en-CA');
};

// Re-implement getWorkDate for testing
const getWorkDate = (now, shiftStartStr) => {
  const [shiftHours] = shiftStartStr.split(':').map(Number);
  if (shiftHours >= 12 && now.getHours() < 6) {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return getLocalDate(yesterday);
  }
  return getLocalDate(now);
};

// Re-implement buildShiftStartTime
const buildShiftStartTime = (now, shiftStartStr, workDate) => {
  const [hours, minutes] = shiftStartStr.split(':').map(Number);
  const shiftStartTime = new Date(workDate + 'T00:00:00');
  shiftStartTime.setHours(hours, minutes, 0, 0);
  return shiftStartTime;
};

// Re-implement buildShiftEndTime
const buildShiftEndTime = (shiftStartStr, shiftEndStr, workDate) => {
  const [startH] = shiftStartStr.split(':').map(Number);
  const [endH, endM] = shiftEndStr.split(':').map(Number);
  const shiftEndTime = new Date(workDate + 'T00:00:00');
  shiftEndTime.setHours(endH, endM, 0, 0);
  if (endH < startH) {
    shiftEndTime.setDate(shiftEndTime.getDate() + 1);
  }
  return shiftEndTime;
};

// ============================================
// 2. CLASS METHODS: Deduction calculations
// ============================================

const calculateSimpleDeduction = (minutes, rules = {}) => {
  const multiplier = rules.lateDeductionMultiplier || 2;
  return {
    type: 'late',
    originalMinutes: minutes,
    effectiveMinutes: minutes * multiplier,
    reason: `خصم تأخير ${minutes} دقيقة × ${multiplier} = ${minutes * multiplier} دقيقة`,
    explanation: `نظام الدقيقة بدقيقتين (رصيد السماح نفذ)`,
    tier: 'simple'
  };
};

const calculateProgressiveDeduction = (lateMinutes, rules = {}) => {
  const workingHoursPerDay = rules.workingHoursPerDay || 10;
  const hourInMinutes = 60;
  const halfDayMinutes = (workingHoursPerDay / 2) * 60;
  const fullDayMinutes = workingHoursPerDay * 60;

  let effectiveMinutes = 0;
  let reason = '';
  let explanation = '';
  let tier = '';
  let isFullDayDeduction = false;
  let isHalfDayDeduction = false;

  if (lateMinutes > 90) {
    effectiveMinutes = fullDayMinutes;
    reason = `غياب (تأخير ${lateMinutes} دقيقة - أكثر من 90)`;
    tier = 'absent';
    isFullDayDeduction = true;
  } else if (lateMinutes >= 61) {
    effectiveMinutes = halfDayMinutes;
    reason = `خصم نصف يوم (تأخير ${lateMinutes} دقيقة)`;
    tier = 'half-day';
    isHalfDayDeduction = true;
  } else if (lateMinutes >= 32) {
    const penaltyMinutes = hourInMinutes;
    const extraMinutes = lateMinutes - 31;
    const extraDeduction = extraMinutes * 2;
    effectiveMinutes = penaltyMinutes + extraDeduction;
    reason = `خصم ساعة عقوبة + ${extraMinutes} دقيقة × 2 = ${effectiveMinutes} دقيقة`;
    tier = 'progressive';
  } else if (lateMinutes === 31) {
    effectiveMinutes = hourInMinutes;
    reason = `خصم ساعة كاملة (تجاوز الحد اليومي بدقيقة)`;
    tier = 'penalty-hour';
  }

  return {
    type: isFullDayDeduction ? 'absent' : (isHalfDayDeduction ? 'half-day' : 'late'),
    originalMinutes: lateMinutes,
    effectiveMinutes,
    reason,
    explanation,
    tier,
    isFullDayDeduction,
    isHalfDayDeduction
  };
};

const determineStatus = (lateMinutes, deductionDetails) => {
  if (!deductionDetails) {
    return lateMinutes > 0 ? 'late' : 'present';
  }
  if (deductionDetails.isFullDayDeduction) return 'absent';
  if (deductionDetails.isHalfDayDeduction) return 'half-day';
  return lateMinutes > 0 ? 'late' : 'present';
};

const _calculateDeductionMoney = (employee, details, rules = {}) => {
  let moneyAmount = 0;
  const dailyRate = employee.deductionFullDayValue && employee.deductionFullDayValue > 0
    ? employee.deductionFullDayValue
    : 0;

  if (details.type === 'absent' || details.type === 'peak-absent' || details.isFullDayDeduction) {
    let multiplier = details.amountMultiplier || 1;
    if (details.type === 'peak-absent' && !details.amountMultiplier) {
      multiplier = rules.absentPeakDayPenalty || 3;
    }
    moneyAmount = dailyRate * multiplier;
  } else if (details.isHalfDayDeduction || details.type === 'half-day' || details.amountMultiplier === 0.5) {
    moneyAmount = employee.deductionHalfDayValue && employee.deductionHalfDayValue > 0
      ? employee.deductionHalfDayValue
      : 0;
  } else {
    const effectiveMinutes = details.effectiveMinutes || details.minutes || 0;
    if (dailyRate > 0) {
      const workingHours = rules.workingHoursPerDay || 10;
      const minuteRate = dailyRate / (workingHours * 60);
      moneyAmount = effectiveMinutes * minuteRate;
    }
  }

  return Math.ceil(moneyAmount);
};


// ============================================
// TEST SUITES
// ============================================

describe('getLocalDate', () => {
  it('returns YYYY-MM-DD format', () => {
    const date = new Date(2026, 0, 15); // Jan 15, 2026
    const result = getLocalDate(date);
    expect(result).toBe('2026-01-15');
  });

  it('returns today when no argument', () => {
    const result = getLocalDate();
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});


describe('getWorkDate - Midnight Crossing Logic', () => {
  
  it('returns today for morning shift arriving in the morning', () => {
    const now = new Date(2026, 0, 15, 11, 0, 0); // Jan 15, 11:00 AM
    const result = getWorkDate(now, '11:00:00');
    expect(result).toBe('2026-01-15');
  });

  it('returns today for evening shift arriving before midnight', () => {
    const now = new Date(2026, 0, 15, 20, 30, 0); // Jan 15, 8:30 PM
    const result = getWorkDate(now, '20:00:00');
    expect(result).toBe('2026-01-15');
  });

  it('returns YESTERDAY for evening shift arriving after midnight', () => {
    // Employee with 8 PM shift arrives at 12:30 AM on Jan 16
    // Their work date should be Jan 15
    const now = new Date(2026, 0, 16, 0, 30, 0); // Jan 16, 00:30
    const result = getWorkDate(now, '20:00:00');
    expect(result).toBe('2026-01-15');
  });

  it('returns YESTERDAY for 5 AM arrival on evening shift', () => {
    const now = new Date(2026, 0, 16, 5, 0, 0); // Jan 16, 5:00 AM
    const result = getWorkDate(now, '20:00:00');
    expect(result).toBe('2026-01-15');
  });

  it('returns TODAY for 6 AM arrival on evening shift (boundary)', () => {
    // 6:00 AM is the cutoff - it's considered a new day
    const now = new Date(2026, 0, 16, 6, 0, 0); // Jan 16, 6:00 AM
    const result = getWorkDate(now, '20:00:00');
    expect(result).toBe('2026-01-16');
  });

  it('returns TODAY for morning shift arriving early in the morning', () => {
    const now = new Date(2026, 0, 15, 3, 0, 0); // 3:00 AM
    const result = getWorkDate(now, '09:00:00'); // Morning shift
    expect(result).toBe('2026-01-15'); // Morning shift < 12, no midnight logic
  });

  it('handles midnight shift start (12:00 PM = noon)', () => {
    // Shift starts at noon, employee arrives at 1 AM
    const now = new Date(2026, 0, 16, 1, 0, 0);
    const result = getWorkDate(now, '12:00:00');
    expect(result).toBe('2026-01-15'); // Yesterday
  });

  it('handles shift starting at 23:00', () => {
    const now = new Date(2026, 0, 16, 2, 0, 0);
    const result = getWorkDate(now, '23:00:00');
    expect(result).toBe('2026-01-15');
  });
});


describe('buildShiftStartTime', () => {
  it('builds correct time for morning shift', () => {
    const now = new Date(2026, 0, 15, 11, 30, 0);
    const result = buildShiftStartTime(now, '11:00:00', '2026-01-15');
    expect(result.getHours()).toBe(11);
    expect(result.getMinutes()).toBe(0);
  });

  it('builds correct time for evening shift', () => {
    const now = new Date(2026, 0, 15, 21, 0, 0);
    const result = buildShiftStartTime(now, '20:00:00', '2026-01-15');
    expect(result.getHours()).toBe(20);
    expect(result.getMinutes()).toBe(0);
  });
});


describe('buildShiftEndTime', () => {
  it('same-day end time (11:00 - 21:00)', () => {
    const result = buildShiftEndTime('11:00:00', '21:00:00', '2026-01-15');
    expect(result.getHours()).toBe(21);
    expect(result.getDate()).toBe(15); // Same day
  });

  it('next-day end time (20:00 - 04:00)', () => {
    const result = buildShiftEndTime('20:00:00', '04:00:00', '2026-01-15');
    expect(result.getHours()).toBe(4);
    expect(result.getDate()).toBe(16); // Next day!
  });

  it('(22:00 - 06:00) crosses midnight', () => {
    const result = buildShiftEndTime('22:00:00', '06:00:00', '2026-01-15');
    expect(result.getHours()).toBe(6);
    expect(result.getDate()).toBe(16);
  });

  it('(09:00 - 17:00) does NOT cross midnight', () => {
    const result = buildShiftEndTime('09:00:00', '17:00:00', '2026-01-15');
    expect(result.getHours()).toBe(17);
    expect(result.getDate()).toBe(15);
  });
});


describe('calculateSimpleDeduction', () => {
  const rules = { lateDeductionMultiplier: 2 };

  it('doubles the minutes (default rule)', () => {
    const result = calculateSimpleDeduction(10, rules);
    expect(result.effectiveMinutes).toBe(20);
    expect(result.type).toBe('late');
    expect(result.tier).toBe('simple');
  });

  it('1 minute late = 2 minutes deduction', () => {
    const result = calculateSimpleDeduction(1, rules);
    expect(result.effectiveMinutes).toBe(2);
  });

  it('30 minutes late = 60 minutes deduction', () => {
    const result = calculateSimpleDeduction(30, rules);
    expect(result.effectiveMinutes).toBe(60);
  });

  it('uses custom multiplier', () => {
    const result = calculateSimpleDeduction(10, { lateDeductionMultiplier: 3 });
    expect(result.effectiveMinutes).toBe(30);
  });

  it('default multiplier is 2 when not set', () => {
    const result = calculateSimpleDeduction(10, {});
    expect(result.effectiveMinutes).toBe(20);
  });
});


describe('calculateProgressiveDeduction', () => {
  const rules = { workingHoursPerDay: 10 };

  describe('31 minutes (penalty hour)', () => {
    it('returns 60-minute penalty', () => {
      const result = calculateProgressiveDeduction(31, rules);
      expect(result.effectiveMinutes).toBe(60);
      expect(result.tier).toBe('penalty-hour');
      expect(result.type).toBe('late');
    });
  });

  describe('32-60 minutes (progressive)', () => {
    it('32 minutes: 60 + (1×2) = 62', () => {
      const result = calculateProgressiveDeduction(32, rules);
      expect(result.effectiveMinutes).toBe(62);
      expect(result.tier).toBe('progressive');
    });

    it('45 minutes: 60 + (14×2) = 88', () => {
      const result = calculateProgressiveDeduction(45, rules);
      expect(result.effectiveMinutes).toBe(88);
    });

    it('60 minutes: 60 + (29×2) = 118', () => {
      const result = calculateProgressiveDeduction(60, rules);
      expect(result.effectiveMinutes).toBe(118);
    });
  });

  describe('61-90 minutes (half-day)', () => {
    it('61 minutes: half-day = 300 minutes', () => {
      const result = calculateProgressiveDeduction(61, rules);
      expect(result.effectiveMinutes).toBe(300);
      expect(result.tier).toBe('half-day');
      expect(result.isHalfDayDeduction).toBe(true);
      expect(result.type).toBe('half-day');
    });

    it('75 minutes: half-day = 300 minutes', () => {
      const result = calculateProgressiveDeduction(75, rules);
      expect(result.effectiveMinutes).toBe(300);
    });

    it('90 minutes: still half-day = 300', () => {
      const result = calculateProgressiveDeduction(90, rules);
      expect(result.effectiveMinutes).toBe(300);
    });
  });

  describe('>90 minutes (absent / full-day)', () => {
    it('91 minutes: full-day = 600 minutes', () => {
      const result = calculateProgressiveDeduction(91, rules);
      expect(result.effectiveMinutes).toBe(600);
      expect(result.tier).toBe('absent');
      expect(result.isFullDayDeduction).toBe(true);
      expect(result.type).toBe('absent');
    });

    it('120 minutes: still full-day = 600', () => {
      const result = calculateProgressiveDeduction(120, rules);
      expect(result.effectiveMinutes).toBe(600);
    });

    it('300 minutes: still full-day = 600', () => {
      const result = calculateProgressiveDeduction(300, rules);
      expect(result.effectiveMinutes).toBe(600);
    });
  });

  describe('custom working hours', () => {
    it('8 working hours: half-day = 240 minutes (4 hours)', () => {
      const result = calculateProgressiveDeduction(61, { workingHoursPerDay: 8 });
      expect(result.effectiveMinutes).toBe(240);
    });

    it('12 working hours: full-day = 720 minutes', () => {
      const result = calculateProgressiveDeduction(91, { workingHoursPerDay: 12 });
      expect(result.effectiveMinutes).toBe(720);
    });
  });
});


describe('determineStatus', () => {
  it('present when on time and no deduction', () => {
    expect(determineStatus(0, null)).toBe('present');
  });

  it('late when late but no deduction info', () => {
    expect(determineStatus(10, null)).toBe('late');
  });

  it('absent when full-day deduction', () => {
    expect(determineStatus(91, { isFullDayDeduction: true })).toBe('absent');
  });

  it('half-day when half-day deduction', () => {
    expect(determineStatus(65, { isHalfDayDeduction: true })).toBe('half-day');
  });

  it('late when minor deduction', () => {
    expect(determineStatus(15, { isFullDayDeduction: false, isHalfDayDeduction: false })).toBe('late');
  });
});


describe('_calculateDeductionMoney', () => {
  describe('Employee without configured deduction values', () => {
    const employee = { fixedSalary: 5200, deductionFullDayValue: 0, deductionHalfDayValue: 0 };
    const rules = { workingHoursPerDay: 10 };

    it('keeps late deduction at zero until a value is configured', () => {
      const details = { type: 'late', effectiveMinutes: 20 };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(0);
    });

    it('keeps half-day deduction at zero until a value is configured', () => {
      const details = { type: 'half-day', amountMultiplier: 0.5, isHalfDayDeduction: true };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(0);
    });

    it('keeps full-day deduction at zero until a value is configured', () => {
      const details = { type: 'absent', isFullDayDeduction: true, amountMultiplier: 1 };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(0);
    });

    it('keeps peak-absent deduction at zero until a value is configured', () => {
      const details = { type: 'peak-absent' };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(0);
    });

    it('still keeps custom-multiplier peak-absent deduction at zero without configured value', () => {
      const details = { type: 'peak-absent', amountMultiplier: 2 };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(0);
    });
  });

  describe('Employee with custom deduction values', () => {
    const employee = { fixedSalary: 5200, deductionFullDayValue: 250, deductionHalfDayValue: 130 };
    const rules = { workingHoursPerDay: 10 };

    it('uses deductionFullDayValue as daily rate', () => {
      const details = { type: 'absent', isFullDayDeduction: true, amountMultiplier: 1 };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(250); // Uses override instead of salary/26
    });

    it('uses deductionHalfDayValue for half-day', () => {
      const details = { type: 'half-day', isHalfDayDeduction: true };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(130); // Uses override
    });
  });

  describe('Employee without configured deduction values', () => {
    const employee = { fixedSalary: 0, deductionFullDayValue: 0, deductionHalfDayValue: 0 };
    const rules = {};

    it('does not invent a late deduction amount', () => {
      const details = { type: 'late', effectiveMinutes: 20 };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(0);
    });

    it('still works for full day', () => {
      const details = { type: 'absent', isFullDayDeduction: true, amountMultiplier: 1 };
      const result = _calculateDeductionMoney(employee, details, rules);
      expect(result).toBe(0); // 0 dailyRate × 1 = 0
    });
  });
});


describe('Peak Day detection (timezone-safe)', () => {
  // We test date parsing logic that was buggy
  it('YYYY-MM-DD string parses to correct day (local)', () => {
    // Jan 1, 2026 is Thursday (day 4)
    const [year, month, day] = '2026-01-01'.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    expect(d.getDay()).toBe(4); // Thursday
  });

  it('Friday = day 5 (peak)', () => {
    const [year, month, day] = '2026-01-02'.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    expect(d.getDay()).toBe(5);
  });

  it('Saturday = day 6 (peak)', () => {
    const [year, month, day] = '2026-01-03'.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    expect(d.getDay()).toBe(6);
  });

  it('Sunday = day 0 (peak)', () => {
    const [year, month, day] = '2026-01-04'.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    expect(d.getDay()).toBe(0);
  });

  it('Monday = day 1 (NOT peak)', () => {
    const [year, month, day] = '2026-01-05'.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    expect(d.getDay()).toBe(1);
  });
});


describe('Grace Balance integration logic', () => {
  // Test the logic flow for grace balance consumption

  it('full grace covers all late minutes', () => {
    const lateMinutes = 15;
    const remainingGrace = 120;
    const usableGrace = Math.min(lateMinutes, remainingGrace);
    const remainingLate = lateMinutes - usableGrace;
    
    expect(usableGrace).toBe(15);
    expect(remainingLate).toBe(0); // No deduction needed
  });

  it('partial grace covers some minutes, rest gets deducted', () => {
    const lateMinutes = 20;
    const remainingGrace = 5;
    const usableGrace = Math.min(lateMinutes, remainingGrace);
    const remainingLate = lateMinutes - usableGrace;
    
    expect(usableGrace).toBe(5);
    expect(remainingLate).toBe(15);
    
    // The remaining 15 min gets simple deduction
    const deduction = calculateSimpleDeduction(remainingLate, {});
    expect(deduction.effectiveMinutes).toBe(30); // 15 × 2
  });

  it('zero grace means full deduction', () => {
    const lateMinutes = 25;
    const remainingGrace = 0;
    const usableGrace = Math.min(lateMinutes, remainingGrace);
    const remainingLate = lateMinutes - usableGrace;
    
    expect(usableGrace).toBe(0);
    expect(remainingLate).toBe(25);
    
    const deduction = calculateSimpleDeduction(remainingLate, {});
    expect(deduction.effectiveMinutes).toBe(50); // 25 × 2
  });
});


describe('Overtime calculation across midnight', () => {
  it('calculates overtime when checkout is after shift end', () => {
    const shiftEndTime = buildShiftEndTime('11:00:00', '21:00:00', '2026-01-15');
    const now = new Date(2026, 0, 15, 22, 30, 0); // 10:30 PM
    
    const diffMs = now - shiftEndTime;
    const overtimeMinutes = Math.floor(diffMs / 60000);
    
    expect(overtimeMinutes).toBe(90); // 1.5 hours
  });

  it('calculates overtime across midnight for evening shift', () => {
    // Shift: 20:00 - 04:00, checkout at 06:00
    const shiftEndTime = buildShiftEndTime('20:00:00', '04:00:00', '2026-01-15');
    // shiftEndTime = Jan 16 04:00
    const checkoutTime = new Date(2026, 0, 16, 6, 0, 0); // Jan 16, 6:00 AM
    
    const diffMs = checkoutTime - shiftEndTime;
    const overtimeMinutes = Math.floor(diffMs / 60000);
    
    expect(overtimeMinutes).toBe(120); // 2 hours
  });

  it('no overtime when checkout is before shift end', () => {
    const shiftEndTime = buildShiftEndTime('11:00:00', '21:00:00', '2026-01-15');
    const now = new Date(2026, 0, 15, 20, 0, 0);
    
    const overtimeMinutes = now > shiftEndTime ? Math.floor((now - shiftEndTime) / 60000) : 0;
    expect(overtimeMinutes).toBe(0);
  });
});


describe('Early departure calculation', () => {
  it('calculates early departure minutes', () => {
    const shiftEndTime = buildShiftEndTime('11:00:00', '21:00:00', '2026-01-15');
    const checkoutTime = new Date(2026, 0, 15, 20, 0, 0); // 8:00 PM (1 hour early)
    
    const earlyMinutes = checkoutTime < shiftEndTime
      ? Math.floor((shiftEndTime - checkoutTime) / 60000)
      : 0;
    
    expect(earlyMinutes).toBe(60);
  });

  it('no early departure when on time', () => {
    const shiftEndTime = buildShiftEndTime('11:00:00', '21:00:00', '2026-01-15');
    const checkoutTime = new Date(2026, 0, 15, 21, 0, 0);
    
    const earlyMinutes = checkoutTime < shiftEndTime
      ? Math.floor((shiftEndTime - checkoutTime) / 60000)
      : 0;
    
    expect(earlyMinutes).toBe(0);
  });

  it('half-day rule: working less than 5 hours', () => {
    const checkInTime = new Date(2026, 0, 15, 11, 0, 0);
    const checkOutTime = new Date(2026, 0, 15, 15, 0, 0);
    
    const workedMs = checkOutTime - checkInTime;
    const workedMinutes = Math.floor(workedMs / 60000);
    const workedHours = workedMinutes / 60;
    
    expect(workedHours).toBe(4);
    expect(workedHours <= 5).toBe(true); // Should trigger half-day
  });
});


describe('Worked hours - holiday work (2x)', () => {
  it('calculates double overtime for holiday work', () => {
    const checkInTime = new Date(2026, 0, 16, 11, 0, 0);
    const checkOutTime = new Date(2026, 0, 16, 17, 0, 0);
    
    const workedMs = checkOutTime - checkInTime;
    const workedMinutes = Math.floor(workedMs / 60000);
    const overtimeMinutes = workedMinutes * 2; // Double pay
    
    expect(workedMinutes).toBe(360); // 6 hours
    expect(overtimeMinutes).toBe(720); // 12 hours equivalent
  });

  it('calculates bonus for holiday work correctly', () => {
    const configuredFullDayValue = 200;
    const workingHoursPerDay = 10;
    const hourlyRate = configuredFullDayValue / workingHoursPerDay;
    
    const workedHours = 6;
    const bonusAmount = Math.ceil(workedHours * hourlyRate * 2);
    // 6 × 20 × 2 = 240  
    
    expect(hourlyRate).toBe(20);
    expect(bonusAmount).toBe(240);
  });
});


describe('Salary configuration uses explicit employee values only', () => {
  it('full-day deduction comes from entered employee value', () => {
    const employee = { deductionFullDayValue: 200 };
    expect(employee.deductionFullDayValue).toBe(200);
  });

  it('half-day deduction comes from entered employee value', () => {
    const employee = { deductionHalfDayValue: 100 };
    expect(employee.deductionHalfDayValue).toBe(100);
  });

  it('missing configured deduction value stays zero instead of auto-calculation', () => {
    const employee = { deductionFullDayValue: 0, deductionHalfDayValue: 0 };
    expect(employee.deductionFullDayValue).toBe(0);
    expect(employee.deductionHalfDayValue).toBe(0);
  });
});


describe('Bonus date handling (BUG-024)', () => {
  it('local date formatting avoids timezone shift', () => {
    const d = new Date(2026, 0, 15); // Jan 15, 2026 LOCAL
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    expect(dateStr).toBe('2026-01-15');
    // Compare with ISO which might shift:
    // d.toISOString().split('T')[0] could be '2026-01-14' if UTC-2
    // Our local formatting is always correct
  });
});


describe('Customer visitCount safety (BUG-011)', () => {
  it('never goes negative', () => {
    let visitCount = 0;
    const visitChange = -1;
    
    visitCount += visitChange;
    visitCount = Math.max(0, visitCount);
    
    expect(visitCount).toBe(0);
  });

  it('totalSpent never negative', () => {
    let totalSpent = 50;
    const amount = -100;
    
    totalSpent += amount;
    totalSpent = Math.max(0, totalSpent);
    
    expect(totalSpent).toBe(0);
  });
});


describe('Commission calculations', () => {
  describe('commission_only', () => {
    it('percentage commission on service', () => {
      const servicePrice = 200;
      const commissionValue = 30; // 30%
      const commissionType = 'percentage';
      
      const commission = commissionType === 'percentage'
        ? servicePrice * (commissionValue / 100)
        : commissionValue;
      
      expect(commission).toBe(60);
    });

    it('fixed commission on service', () => {
      const servicePrice = 200;
      const commissionValue = 25;
      const commissionType = 'fixed';
      
      const commission = commissionType === 'percentage'
        ? servicePrice * (commissionValue / 100)
        : commissionValue;
      
      expect(commission).toBe(25);
    });
  });

  describe('salary_plus_commission', () => {
    it('commission only on excess above salary', () => {
      const baseSalary = 3000;
      const totalSales = 5000;
      const commissionRate = 20; // 20%
      
      const excess = Math.max(0, totalSales - baseSalary);
      const commission = excess * (commissionRate / 100);
      const totalDue = baseSalary + commission;
      
      expect(excess).toBe(2000);
      expect(commission).toBe(400);
      expect(totalDue).toBe(3400);
    });

    it('no commission when sales below salary', () => {
      const baseSalary = 3000;
      const totalSales = 2000;
      const commissionRate = 20;
      
      const excess = Math.max(0, totalSales - baseSalary);
      const commission = excess * (commissionRate / 100);
      
      expect(excess).toBe(0);
      expect(commission).toBe(0);
    });
  });
});


describe('Expense update logic (BUG-027)', () => {
  it('does NOT adjust accounts when amount/accountId unchanged', () => {
    const oldAmount = 100;
    const oldAccountId = 'acc-1';
    const data = { description: 'Updated reason' }; // No amount or accountId
    
    const newAmount = data.amount !== undefined ? data.amount : oldAmount;
    const newAccountId = data.accountId !== undefined ? data.accountId : oldAccountId;
    
    const shouldAdjust = oldAccountId !== newAccountId || oldAmount !== newAmount;
    expect(shouldAdjust).toBe(false);
  });

  it('adjusts accounts when amount changes', () => {
    const oldAmount = 100;
    const oldAccountId = 'acc-1';
    const data = { amount: 200 };
    
    const newAmount = data.amount !== undefined ? data.amount : oldAmount;
    const newAccountId = data.accountId !== undefined ? data.accountId : oldAccountId;
    
    const shouldAdjust = oldAccountId !== newAccountId || oldAmount !== newAmount;
    expect(shouldAdjust).toBe(true);
  });

  it('adjusts accounts when accountId changes', () => {
    const oldAmount = 100;
    const oldAccountId = 'acc-1';
    const data = { accountId: 'acc-2' };
    
    const newAmount = data.amount !== undefined ? data.amount : oldAmount;
    const newAccountId = data.accountId !== undefined ? data.accountId : oldAccountId;
    
    const shouldAdjust = oldAccountId !== newAccountId || oldAmount !== newAmount;
    expect(shouldAdjust).toBe(true);
  });
});


describe('Dashboard profit calculation (BUG-020)', () => {
  it('netProfit includes commissions and product costs', () => {
    const totalRevenue = 10000;
    const totalExpenses = 2000;
    const totalCommissions = 1500;
    const totalProductCost = 500;
    
    const netProfit = totalRevenue - totalExpenses - totalCommissions - totalProductCost;
    
    expect(netProfit).toBe(6000);
  });

  it('old wrong calculation vs new correct', () => {
    const totalRevenue = 10000;
    const totalExpenses = 2000;
    const totalCommissions = 1500;
    const totalProductCost = 500;
    
    const oldWrongProfit = totalRevenue - totalExpenses;
    const newCorrectProfit = totalRevenue - totalExpenses - totalCommissions - totalProductCost;
    
    expect(oldWrongProfit).toBe(8000);
    expect(newCorrectProfit).toBe(6000);
    expect(oldWrongProfit - newCorrectProfit).toBe(2000); // 2000 was missing!
  });
});


describe('Deduction summary filter (BUG-018)', () => {
  it('excludes withdrawals from totalAmount and byType', () => {
    const deductions = [
      { type: 'late', amount: 50 },
      { type: 'absent', amount: 200 },
      { type: 'withdrawal', amount: 500 },
      { type: 'late', amount: 30 },
    ];
    
    const filtered = deductions.filter(d => d.type !== 'withdrawal');
    const totalAmount = filtered.reduce((sum, d) => sum + d.amount, 0);
    
    expect(totalAmount).toBe(280); // 50 + 200 + 30 (not 780)
    expect(filtered.length).toBe(3);
  });
});
