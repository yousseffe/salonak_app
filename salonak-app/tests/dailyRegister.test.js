import { describe, expect, it } from 'vitest';
import { buildDailyRegister } from '../src/lib/dailyRegister';

const accounts = [{ id: 'c', name: 'cash', type: 'cash' }, { id: 'v', name: 'voda', type: 'vodafone_cash' }];

describe('daily register', () => {
  const day = buildDailyRegister({
    day: '2026-12-24',
    accounts,
    employees: [{ id: 'e', name: 'Sam' }],
    invoices: [
      { id: '1', total: 150, payment: { breakdown: [{ method: 'cash', amount: 100, accountId: 'c' }, { method: 'vodafone_cash', amount: 50, accountId: 'v' }] } },
      { id: '2', total: 40, paymentMethod: 'cash' },
      { id: '3', total: 999, isVoided: true },
    ],
    expenses: [{ id: 'x', amount: 30, accountId: 'c', category: 'salary' }],
    deductions: [
      { employeeId: 'e', amount: 30, type: 'withdrawal', date: '2026-12-24' },
      { employeeId: 'e', amount: 70, type: 'withdrawal', date: '2026-12-23' },
      { employeeId: 'e', amount: 5, type: 'late', date: '2026-12-24' },
    ],
  });

  it('splits split payments between their accounts', () => {
    expect(day.accounts.map((a) => [a.id, a.in, a.out])).toEqual([['c', 140, 30], ['v', 50, 0]]);
  });

  it('counts a withdrawal once and only on its own day', () => {
    expect([day.income, day.spent, day.net]).toEqual([190, 30, 160]);
    expect(day.withdrawals).toEqual([{ employeeId: 'e', name: 'Sam', amount: 30, count: 1 }]);
  });
});
