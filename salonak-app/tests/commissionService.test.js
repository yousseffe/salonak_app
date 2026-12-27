/**
 * Commission Service - Unit Tests
 * Covers: calculateCommissionAmount, salary types, salary+commission, edge cases
 */
import { describe, it, expect } from 'vitest';

// ============ EXTRACTED PURE LOGIC ============

const calculateCommissionAmount = ({ itemPrice, commissionType, commissionValue }) => {
  const price = Number(itemPrice) || 0;
  const value = Number(commissionValue) || 0;
  let amount = commissionType === 'percentage' ? (price * value) / 100 : value;
  amount = Math.max(0, amount);
  return Math.round((amount + Number.EPSILON) * 100) / 100;
};

const calculateSalaryPlusCommission = (baseSalary, totalWork, commissionRate) => {
  const commissionBase = Math.max(0, totalWork - baseSalary);
  const commission = commissionBase > 0 ? (commissionBase * commissionRate) / 100 : 0;
  return {
    baseSalary,
    totalWork,
    commissionBase,
    totalCommission: Math.round((commission + Number.EPSILON) * 100) / 100,
    totalDue: baseSalary + Math.round((commission + Number.EPSILON) * 100) / 100,
  };
};

const determineSalaryType = (employee) => {
  if (employee.salaryType) return employee.salaryType;
  if (employee.type === 'salary') return 'salary_only';
  if (employee.type === 'commission') return 'commission_only';
  if (employee.type === 'both') return 'salary_plus_commission';
  return 'commission_only';
};

// ============ TESTS ============

describe('Commission: calculateCommissionAmount', () => {
  describe('percentage type', () => {
    it('30% of 100 = 30', () => {
      expect(calculateCommissionAmount({ itemPrice: 100, commissionType: 'percentage', commissionValue: 30 })).toBe(30);
    });
    it('50% of 200 = 100', () => {
      expect(calculateCommissionAmount({ itemPrice: 200, commissionType: 'percentage', commissionValue: 50 })).toBe(100);
    });
    it('100% of 500 = 500', () => {
      expect(calculateCommissionAmount({ itemPrice: 500, commissionType: 'percentage', commissionValue: 100 })).toBe(500);
    });
    it('0% = 0', () => {
      expect(calculateCommissionAmount({ itemPrice: 100, commissionType: 'percentage', commissionValue: 0 })).toBe(0);
    });
    it('fractional result rounds to 2 decimals', () => {
      expect(calculateCommissionAmount({ itemPrice: 33, commissionType: 'percentage', commissionValue: 33 })).toBe(10.89);
    });
  });

  describe('fixed type', () => {
    it('fixed 25 regardless of price', () => {
      expect(calculateCommissionAmount({ itemPrice: 100, commissionType: 'fixed', commissionValue: 25 })).toBe(25);
      expect(calculateCommissionAmount({ itemPrice: 999, commissionType: 'fixed', commissionValue: 25 })).toBe(25);
    });
    it('fixed 0 = 0', () => {
      expect(calculateCommissionAmount({ itemPrice: 100, commissionType: 'fixed', commissionValue: 0 })).toBe(0);
    });
  });

  describe('edge cases', () => {
    it('negative commission value → clamps to 0', () => {
      expect(calculateCommissionAmount({ itemPrice: 100, commissionType: 'percentage', commissionValue: -10 })).toBe(0);
    });
    it('zero price → 0 commission', () => {
      expect(calculateCommissionAmount({ itemPrice: 0, commissionType: 'percentage', commissionValue: 50 })).toBe(0);
    });
    it('null/undefined price → 0', () => {
      expect(calculateCommissionAmount({ itemPrice: null, commissionType: 'percentage', commissionValue: 50 })).toBe(0);
      expect(calculateCommissionAmount({ itemPrice: undefined, commissionType: 'fixed', commissionValue: 25 })).toBe(25);
    });
    it('string price → converts to number', () => {
      expect(calculateCommissionAmount({ itemPrice: '200', commissionType: 'percentage', commissionValue: 10 })).toBe(20);
    });
    it('very large price', () => {
      expect(calculateCommissionAmount({ itemPrice: 1000000, commissionType: 'percentage', commissionValue: 1 })).toBe(10000);
    });
  });
});

describe('Commission: salary_plus_commission calculation', () => {
  it('sales exceed salary → commission on excess', () => {
    const r = calculateSalaryPlusCommission(3000, 5000, 20);
    expect(r.commissionBase).toBe(2000);
    expect(r.totalCommission).toBe(400);
    expect(r.totalDue).toBe(3400);
  });

  it('sales equal salary → no commission', () => {
    const r = calculateSalaryPlusCommission(3000, 3000, 20);
    expect(r.commissionBase).toBe(0);
    expect(r.totalCommission).toBe(0);
    expect(r.totalDue).toBe(3000);
  });

  it('sales below salary → no commission, still get salary', () => {
    const r = calculateSalaryPlusCommission(3000, 1000, 20);
    expect(r.commissionBase).toBe(0);
    expect(r.totalCommission).toBe(0);
    expect(r.totalDue).toBe(3000);
  });

  it('zero salary → all sales are commission base', () => {
    const r = calculateSalaryPlusCommission(0, 5000, 20);
    expect(r.commissionBase).toBe(5000);
    expect(r.totalCommission).toBe(1000);
    expect(r.totalDue).toBe(1000);
  });

  it('zero commission rate → only salary', () => {
    const r = calculateSalaryPlusCommission(3000, 5000, 0);
    expect(r.totalCommission).toBe(0);
    expect(r.totalDue).toBe(3000);
  });

  it('very high sales with low rate', () => {
    const r = calculateSalaryPlusCommission(5000, 100000, 5);
    expect(r.commissionBase).toBe(95000);
    expect(r.totalCommission).toBe(4750);
    expect(r.totalDue).toBe(9750);
  });

  it('fractional commission rounds correctly', () => {
    const r = calculateSalaryPlusCommission(1000, 1333, 33);
    // excess = 333, commission = 333 * 33 / 100 = 109.89
    expect(r.totalCommission).toBe(109.89);
  });
});

describe('Commission: determineSalaryType (legacy mapping)', () => {
  it('modern salaryType takes precedence', () => {
    expect(determineSalaryType({ salaryType: 'salary_plus_commission', type: 'salary' })).toBe('salary_plus_commission');
  });
  it('legacy type=salary → salary_only', () => {
    expect(determineSalaryType({ type: 'salary' })).toBe('salary_only');
  });
  it('legacy type=commission → commission_only', () => {
    expect(determineSalaryType({ type: 'commission' })).toBe('commission_only');
  });
  it('legacy type=both → salary_plus_commission', () => {
    expect(determineSalaryType({ type: 'both' })).toBe('salary_plus_commission');
  });
  it('no type at all → defaults to commission_only', () => {
    expect(determineSalaryType({})).toBe('commission_only');
  });
});

describe('Commission: Multi-item invoice commission', () => {
  it('each item calculated independently', () => {
    const items = [
      { price: 200, quantity: 1, commType: 'percentage', commValue: 30 },
      { price: 100, quantity: 2, commType: 'percentage', commValue: 20 },
      { price: 50, quantity: 1, commType: 'fixed', commValue: 10 },
    ];
    const commissions = items.map(i =>
      calculateCommissionAmount({
        itemPrice: i.price * i.quantity,
        commissionType: i.commType,
        commissionValue: i.commValue,
      })
    );
    expect(commissions[0]).toBe(60);   // 200 × 30%
    expect(commissions[1]).toBe(40);   // 200 × 20%
    expect(commissions[2]).toBe(10);   // fixed 10
    expect(commissions.reduce((s, c) => s + c, 0)).toBe(110);
  });

  it('zero commission items are valid', () => {
    const c = calculateCommissionAmount({ itemPrice: 500, commissionType: 'percentage', commissionValue: 0 });
    expect(c).toBe(0);
  });
});
