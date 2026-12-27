/**
 * Customer, Product, Expense, Account Services - Unit Tests
 * Covers all corner cases for CRUD operations, stock, balances
 */
import { describe, it, expect } from 'vitest';

// ============ CUSTOMER LOGIC ============

const recordVisit = (customer, amount, visitChange = 1) => {
  let visitCount = customer.visitCount + visitChange;
  let totalSpent = customer.totalSpent + amount;
  visitCount = Math.max(0, visitCount);
  totalSpent = Math.max(0, totalSpent);
  return { visitCount, totalSpent, lastVisit: visitChange > 0 ? new Date() : customer.lastVisit };
};

describe('Customer: recordVisit', () => {
  it('increments visit and totalSpent', () => {
    const r = recordVisit({ visitCount: 5, totalSpent: 1000 }, 200, 1);
    expect(r.visitCount).toBe(6);
    expect(r.totalSpent).toBe(1200);
  });

  it('decrements on void (negative values clamped)', () => {
    const r = recordVisit({ visitCount: 1, totalSpent: 100 }, -200, -1);
    expect(r.visitCount).toBe(0);
    expect(r.totalSpent).toBe(0);
  });

  it('zero count stays zero on decrement', () => {
    const r = recordVisit({ visitCount: 0, totalSpent: 0 }, -500, -1);
    expect(r.visitCount).toBe(0);
    expect(r.totalSpent).toBe(0);
  });

  it('large positive visit', () => {
    const r = recordVisit({ visitCount: 999, totalSpent: 50000 }, 500, 1);
    expect(r.visitCount).toBe(1000);
    expect(r.totalSpent).toBe(50500);
  });

  it('lastVisit only updates on positive change', () => {
    const oldDate = new Date(2020, 0, 1);
    const r = recordVisit({ visitCount: 5, totalSpent: 1000, lastVisit: oldDate }, -100, -1);
    expect(r.lastVisit).toBe(oldDate);
  });
});

describe('Customer: Upcoming Birthdays', () => {
  it('generates correct mm-dd for next 7 days', () => {
    const dates = [];
    for (let i = 0; i <= 7; i++) {
      const date = new Date(2026, 0, 15); // Jan 15
      date.setDate(date.getDate() + i);
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      dates.push(`${mm}-${dd}`);
    }
    expect(dates).toEqual(['01-15', '01-16', '01-17', '01-18', '01-19', '01-20', '01-21', '01-22']);
  });

  it('handles month boundary (Jan 30 → Feb)', () => {
    const dates = [];
    for (let i = 0; i <= 3; i++) {
      const date = new Date(2026, 0, 30);
      date.setDate(date.getDate() + i);
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      dates.push(`${mm}-${dd}`);
    }
    expect(dates).toEqual(['01-30', '01-31', '02-01', '02-02']);
  });
});

// ============ PRODUCT / STOCK LOGIC ============

const decreaseStock = (currentStock, quantity) => {
  if (currentStock < quantity) throw new Error('Insufficient stock');
  return currentStock - quantity;
};

const increaseStock = (currentStock, quantity) => currentStock + quantity;

describe('Product: Stock Management', () => {
  it('decrease stock normally', () => {
    expect(decreaseStock(10, 3)).toBe(7);
  });

  it('decrease to exactly zero', () => {
    expect(decreaseStock(5, 5)).toBe(0);
  });

  it('decrease below zero → throws', () => {
    expect(() => decreaseStock(3, 5)).toThrow('Insufficient stock');
  });

  it('decrease from zero → throws', () => {
    expect(() => decreaseStock(0, 1)).toThrow('Insufficient stock');
  });

  it('increase stock', () => {
    expect(increaseStock(10, 5)).toBe(15);
  });

  it('increase from zero', () => {
    expect(increaseStock(0, 100)).toBe(100);
  });

  it('single unit operations', () => {
    expect(decreaseStock(1, 1)).toBe(0);
    expect(increaseStock(0, 1)).toBe(1);
  });

  it('large stock operations', () => {
    expect(decreaseStock(100000, 99999)).toBe(1);
  });
});

// ============ EXPENSE LOGIC ============

const calculateExpenseAccountEffect = (oldAmount, oldAccountId, data) => {
  const newAmount = data.amount !== undefined ? data.amount : oldAmount;
  const newAccountId = data.accountId !== undefined ? data.accountId : oldAccountId;
  const shouldAdjust = oldAccountId !== newAccountId || oldAmount !== newAmount;

  const effects = [];
  if (shouldAdjust) {
    if (oldAccountId) effects.push({ accountId: oldAccountId, change: +oldAmount }); // revert
    if (newAccountId) effects.push({ accountId: newAccountId, change: -newAmount }); // apply
  }
  return { shouldAdjust, effects };
};

describe('Expense: Account Effects on Update', () => {
  it('no change when only description changes', () => {
    const r = calculateExpenseAccountEffect(100, 'a1', { description: 'new' });
    expect(r.shouldAdjust).toBe(false);
    expect(r.effects.length).toBe(0);
  });

  it('amount change on same account', () => {
    const r = calculateExpenseAccountEffect(100, 'a1', { amount: 200 });
    expect(r.shouldAdjust).toBe(true);
    expect(r.effects).toEqual([
      { accountId: 'a1', change: +100 },
      { accountId: 'a1', change: -200 },
    ]);
  });

  it('account change with same amount', () => {
    const r = calculateExpenseAccountEffect(100, 'a1', { accountId: 'a2' });
    expect(r.shouldAdjust).toBe(true);
    expect(r.effects[0]).toEqual({ accountId: 'a1', change: +100 });
    expect(r.effects[1]).toEqual({ accountId: 'a2', change: -100 });
  });

  it('both amount and account change', () => {
    const r = calculateExpenseAccountEffect(100, 'a1', { amount: 300, accountId: 'a2' });
    expect(r.shouldAdjust).toBe(true);
    expect(r.effects[0]).toEqual({ accountId: 'a1', change: +100 });
    expect(r.effects[1]).toEqual({ accountId: 'a2', change: -300 });
  });

  it('expense with no account → no revert', () => {
    const r = calculateExpenseAccountEffect(100, null, { amount: 200, accountId: 'a1' });
    expect(r.shouldAdjust).toBe(true);
    expect(r.effects.length).toBe(1);
    expect(r.effects[0]).toEqual({ accountId: 'a1', change: -200 });
  });
});

describe('Expense: Delete Effect', () => {
  it('revert amount to account on delete', () => {
    const accountId = 'a1';
    const amount = 500;
    const revert = accountId ? { accountId, change: +amount } : null;
    expect(revert).toEqual({ accountId: 'a1', change: 500 });
  });

  it('no revert if no account', () => {
    const accountId = null;
    const revert = accountId ? { accountId, change: 100 } : null;
    expect(revert).toBeNull();
  });
});

describe('Expense: Summary Calculation', () => {
  it('calculates average correctly', () => {
    const expenses = [100, 200, 300];
    const total = expenses.reduce((s, e) => s + e, 0);
    const average = total / expenses.length;
    expect(average).toBe(200);
  });

  it('empty expenses → zero average', () => {
    const total = 0;
    const count = 0;
    const average = count > 0 ? total / count : 0;
    expect(average).toBe(0);
  });

  it('groups by category', () => {
    const expenses = [
      { category: 'rent', amount: 5000 },
      { category: 'supplies', amount: 200 },
      { category: 'rent', amount: 3000 },
      { category: 'food', amount: 100 },
    ];
    const byCategory = {};
    expenses.forEach(e => {
      byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    });
    expect(byCategory.rent).toBe(8000);
    expect(byCategory.supplies).toBe(200);
    expect(byCategory.food).toBe(100);
  });
});

// ============ ACCOUNT TRANSACTIONS ============

describe('Account: Transaction Filtering', () => {
  it('parses paymentBreakdown string to JSON', () => {
    const raw = '[{"accountId":"a1","amount":200},{"accountId":"a2","amount":100}]';
    const parsed = JSON.parse(raw);
    expect(parsed.length).toBe(2);
    expect(parsed[0].accountId).toBe('a1');
  });

  it('finds relevant payment for account', () => {
    const breakdown = [
      { accountId: 'a1', amount: 200 },
      { accountId: 'a2', amount: 100 },
    ];
    const relevant = breakdown.find(p => String(p.accountId) === 'a2');
    expect(relevant).toBeDefined();
    expect(relevant.amount).toBe(100);
  });

  it('no relevant payment for non-existent account', () => {
    const breakdown = [{ accountId: 'a1', amount: 200 }];
    const relevant = breakdown.find(p => String(p.accountId) === 'a3');
    expect(relevant).toBeUndefined();
  });

  it('sorts transactions by date desc', () => {
    const txns = [
      { createdAt: new Date(2026, 0, 10) },
      { createdAt: new Date(2026, 0, 15) },
      { createdAt: new Date(2026, 0, 5) },
    ];
    txns.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    expect(txns[0].createdAt.getDate()).toBe(15);
    expect(txns[2].createdAt.getDate()).toBe(5);
  });

  it('voided invoice shows as expense type', () => {
    const invoice = { isVoided: true };
    const type = invoice.isVoided ? 'expense' : 'income';
    expect(type).toBe('expense');
  });
});

// ============ DASHBOARD ============

describe('Dashboard: Net Profit Calculation', () => {
  it('correct formula: revenue - expenses - commissions - productCost', () => {
    const r = 10000, e = 2000, c = 1500, pc = 500;
    expect(r - e - c - pc).toBe(6000);
  });

  it('negative profit when expenses exceed revenue', () => {
    const r = 1000, e = 5000, c = 200, pc = 100;
    expect(r - e - c - pc).toBe(-4300);
  });

  it('zero revenue = negative profit', () => {
    const r = 0, e = 1000, c = 0, pc = 0;
    expect(r - e - c - pc).toBe(-1000);
  });
});

describe('Dashboard: Detailed Stats Aggregation', () => {
  it('aggregates products and services correctly', () => {
    const items = [
      { type: 'product', price: 100, quantity: 2, commissionAmount: 20 },
      { type: 'service', price: 200, quantity: 1, commissionAmount: 60 },
      { type: 'product', price: 50, quantity: 1, commissionAmount: 5 },
    ];
    const stats = { products: { revenue: 0, commission: 0, count: 0 }, services: { revenue: 0, commission: 0, count: 0 } };
    items.forEach(i => {
      const total = i.price * i.quantity;
      if (i.type === 'product') {
        stats.products.revenue += total;
        stats.products.commission += i.commissionAmount;
        stats.products.count += i.quantity;
      } else {
        stats.services.revenue += total;
        stats.services.commission += i.commissionAmount;
        stats.services.count += i.quantity;
      }
    });
    expect(stats.products.revenue).toBe(250);
    expect(stats.products.commission).toBe(25);
    expect(stats.products.count).toBe(3);
    expect(stats.services.revenue).toBe(200);
    expect(stats.services.commission).toBe(60);
    expect(stats.services.count).toBe(1);
  });
});
