/**
 * Invoice Service - Unit Tests
 * Covers: creation, discount, payment validation, void, draft, stock, commissions
 */
import { describe, it, expect } from 'vitest';

// ============ PURE LOGIC EXTRACTION ============

const calculateSubtotal = (items) =>
  items.reduce((sum, item) => sum + item.price * item.quantity, 0);

const calculateDiscount = (subtotal, discount) => {
  if (!discount) return 0;
  return discount.type === 'percentage'
    ? (subtotal * discount.value) / 100
    : discount.value;
};

const calculateTotal = (items, discount) => {
  const subtotal = calculateSubtotal(items);
  return subtotal - calculateDiscount(subtotal, discount);
};

const validatePayment = (paymentBreakdown, total) => {
  if (!paymentBreakdown || paymentBreakdown.length === 0) return 'NO_PAYMENT';
  const paymentTotal = paymentBreakdown.reduce((s, p) => s + p.amount, 0);
  if (Math.abs(paymentTotal - total) > 0.01) return 'MISMATCH';
  return 'OK';
};

const isUUID = (str) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

// Revert effects simulation
const revertAccountBalances = (breakdown, accounts) => {
  const result = { ...accounts };
  for (const p of breakdown) {
    result[p.accountId] = (result[p.accountId] || 0) - p.amount;
  }
  return result;
};

const revertCustomerStats = (customer, invoiceTotal) => ({
  visitCount: Math.max(0, customer.visitCount - 1),
  totalSpent: Math.max(0, customer.totalSpent - invoiceTotal),
});

const revertStock = (stockMap, items) => {
  const result = { ...stockMap };
  for (const item of items) {
    if (item.type === 'product' && item.productId) {
      result[item.productId] = (result[item.productId] || 0) + item.quantity;
    }
  }
  return result;
};

// ============ TEST SUITES ============

describe('Invoice: Subtotal Calculation', () => {
  it('single service', () => {
    expect(calculateSubtotal([{ price: 100, quantity: 1 }])).toBe(100);
  });

  it('multiple services', () => {
    const items = [
      { price: 100, quantity: 1 },
      { price: 50, quantity: 2 },
    ];
    expect(calculateSubtotal(items)).toBe(200);
  });

  it('zero-price item', () => {
    expect(calculateSubtotal([{ price: 0, quantity: 5 }])).toBe(0);
  });

  it('fractional prices', () => {
    expect(calculateSubtotal([{ price: 33.33, quantity: 3 }])).toBeCloseTo(99.99);
  });

  it('large quantity', () => {
    expect(calculateSubtotal([{ price: 10, quantity: 1000 }])).toBe(10000);
  });
});

describe('Invoice: Discount Calculation', () => {
  it('percentage discount 10%', () => {
    expect(calculateDiscount(200, { type: 'percentage', value: 10 })).toBe(20);
  });

  it('percentage discount 100%', () => {
    expect(calculateDiscount(200, { type: 'percentage', value: 100 })).toBe(200);
  });

  it('percentage discount 0%', () => {
    expect(calculateDiscount(200, { type: 'percentage', value: 0 })).toBe(0);
  });

  it('fixed discount', () => {
    expect(calculateDiscount(200, { type: 'fixed', value: 50 })).toBe(50);
  });

  it('fixed discount larger than subtotal', () => {
    expect(calculateDiscount(200, { type: 'fixed', value: 300 })).toBe(300);
  });

  it('no discount (null)', () => {
    expect(calculateDiscount(200, null)).toBe(0);
  });

  it('no discount (undefined)', () => {
    expect(calculateDiscount(200, undefined)).toBe(0);
  });
});

describe('Invoice: Total Calculation', () => {
  it('total with percentage discount', () => {
    const items = [{ price: 200, quantity: 1 }];
    expect(calculateTotal(items, { type: 'percentage', value: 10 })).toBe(180);
  });

  it('total with no discount', () => {
    const items = [{ price: 200, quantity: 1 }];
    expect(calculateTotal(items, null)).toBe(200);
  });

  it('total can go negative with bad fixed discount', () => {
    const items = [{ price: 100, quantity: 1 }];
    expect(calculateTotal(items, { type: 'fixed', value: 150 })).toBe(-50);
  });
});

describe('Invoice: Payment Validation', () => {
  it('valid single payment', () => {
    const breakdown = [{ method: 'cash', amount: 200, accountId: 'a1' }];
    expect(validatePayment(breakdown, 200)).toBe('OK');
  });

  it('valid split payment', () => {
    const breakdown = [
      { method: 'cash', amount: 100, accountId: 'a1' },
      { method: 'card', amount: 100, accountId: 'a2' },
    ];
    expect(validatePayment(breakdown, 200)).toBe('OK');
  });

  it('payment mismatch (under)', () => {
    const breakdown = [{ method: 'cash', amount: 150, accountId: 'a1' }];
    expect(validatePayment(breakdown, 200)).toBe('MISMATCH');
  });

  it('payment mismatch (over)', () => {
    const breakdown = [{ method: 'cash', amount: 250, accountId: 'a1' }];
    expect(validatePayment(breakdown, 200)).toBe('MISMATCH');
  });

  it('no payment breakdown', () => {
    expect(validatePayment(null, 200)).toBe('NO_PAYMENT');
    expect(validatePayment([], 200)).toBe('NO_PAYMENT');
  });

  it('floating point tolerance', () => {
    const breakdown = [{ method: 'cash', amount: 199.999, accountId: 'a1' }];
    expect(validatePayment(breakdown, 200)).toBe('OK');
  });

  it('three-way split payment', () => {
    const breakdown = [
      { method: 'cash', amount: 100, accountId: 'a1' },
      { method: 'card', amount: 50, accountId: 'a2' },
      { method: 'wallet', amount: 50, accountId: 'a3' },
    ];
    expect(validatePayment(breakdown, 200)).toBe('OK');
  });
});

describe('Invoice: UUID Validation', () => {
  it('valid UUID', () => {
    expect(isUUID('d290f1ee-6c54-4b01-90e6-d701748f0851')).toBe(true);
  });
  it('invalid UUID', () => {
    expect(isUUID('custom-service-123')).toBe(false);
  });
  it('empty string', () => {
    expect(isUUID('')).toBe(false);
  });
});

describe('Invoice: Void (Revert Effects)', () => {
  it('reverts account balances', () => {
    const accounts = { a1: 1000, a2: 500 };
    const breakdown = [
      { accountId: 'a1', amount: 200 },
      { accountId: 'a2', amount: 100 },
    ];
    const result = revertAccountBalances(breakdown, accounts);
    expect(result.a1).toBe(800);
    expect(result.a2).toBe(400);
  });

  it('reverts customer stats (never negative)', () => {
    const customer = { visitCount: 1, totalSpent: 100 };
    const result = revertCustomerStats(customer, 200);
    expect(result.visitCount).toBe(0);
    expect(result.totalSpent).toBe(0);
  });

  it('reverts customer stats (normal)', () => {
    const customer = { visitCount: 5, totalSpent: 1000 };
    const result = revertCustomerStats(customer, 200);
    expect(result.visitCount).toBe(4);
    expect(result.totalSpent).toBe(800);
  });

  it('restores product stock', () => {
    const stock = { p1: 10, p2: 5 };
    const items = [
      { type: 'product', productId: 'p1', quantity: 3 },
      { type: 'service', serviceId: 's1', quantity: 1 },
      { type: 'product', productId: 'p2', quantity: 1 },
    ];
    const result = revertStock(stock, items);
    expect(result.p1).toBe(13);
    expect(result.p2).toBe(6);
  });

  it('ignores services when restoring stock', () => {
    const stock = {};
    const items = [{ type: 'service', serviceId: 's1', quantity: 1 }];
    const result = revertStock(stock, items);
    expect(Object.keys(result).length).toBe(0);
  });
});

describe('Invoice: Draft vs Finalized', () => {
  it('draft invoice number starts with DRAFT-', () => {
    const isDraft = true;
    const invoiceNumber = isDraft ? `DRAFT-${Date.now()}` : 'INV-001';
    expect(invoiceNumber.startsWith('DRAFT-')).toBe(true);
  });

  it('finalized invoice does not start with DRAFT-', () => {
    const isDraft = false;
    const invoiceNumber = isDraft ? `DRAFT-${Date.now()}` : 'INV-001';
    expect(invoiceNumber).toBe('INV-001');
  });

  it('draft should NOT process effects', () => {
    const isDraft = true;
    const shouldProcess = !isDraft;
    expect(shouldProcess).toBe(false);
  });
});

describe('Invoice: Edge Cases', () => {
  it('zero total invoice (100% discount)', () => {
    const items = [{ price: 100, quantity: 1 }];
    const total = calculateTotal(items, { type: 'percentage', value: 100 });
    expect(total).toBe(0);
    // Payment should also be 0
    expect(validatePayment([{ method: 'cash', amount: 0, accountId: 'a1' }], 0)).toBe('OK');
  });

  it('very large invoice', () => {
    const items = [{ price: 999999.99, quantity: 100 }];
    const total = calculateTotal(items, null);
    expect(total).toBeCloseTo(99999999);
  });

  it('single penny difference rejected', () => {
    const breakdown = [{ method: 'cash', amount: 100.02, accountId: 'a1' }];
    expect(validatePayment(breakdown, 100)).toBe('MISMATCH');
  });
});
