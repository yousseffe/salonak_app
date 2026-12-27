import { describe, expect, it } from 'vitest';

import { calculateQuarterlyAccountAnalysis } from '../src/lib/quarterlyAccountsExport.ts';

const account = {
  id: 'cash',
  name: 'الخزينة',
  type: 'cash',
  balance: 1000,
  currency: 'EGP',
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

function record(id, type, amount, date, createdAt = date) {
  return {
    account,
    transaction: {
      id,
      type,
      amount,
      description: id,
      date: new Date(date),
      createdAt: new Date(createdAt),
    },
  };
}

describe('quarterly accounts analysis', () => {
  it('uses the financial transaction date and separates real income from expenses', () => {
    const analysis = calculateQuarterlyAccountAnalysis([
      record('q1-income', 'income', 1000, '2026-03-31T12:00:00.000Z'),
      record('q1-expense', 'expense', 250, '2026-02-10T12:00:00.000Z'),
      record('q2-income', 'income', 700, '2026-04-01T12:00:00.000Z'),
      record('dated-expense', 'expense', 100, '2026-03-15T12:00:00.000Z', '2026-07-01T12:00:00.000Z'),
    ], new Date('2026-07-31T12:00:00.000Z'));

    expect(analysis.periods.map((period) => period.key)).toEqual(['2026-Q1', '2026-Q2', '2026-Q3']);
    expect(analysis.periods[0]).toMatchObject({ income: 1000, expenses: 350, netCashFlow: 650, transactionCount: 3 });
    expect(analysis.periods[1]).toMatchObject({ income: 700, expenses: 0, netCashFlow: 700, transactionCount: 1 });
    expect(analysis.periods[2]).toMatchObject({ income: 0, expenses: 0, netCashFlow: 0, transactionCount: 0 });
  });

  it('keeps transfers and adjustments visible without treating them as profit or expense', () => {
    const analysis = calculateQuarterlyAccountAnalysis([
      record('transfer', 'transfer', 500, '2026-07-10T12:00:00.000Z'),
      record('adjustment', 'adjustment', 50, '2026-07-11T12:00:00.000Z'),
    ], new Date('2026-07-31T12:00:00.000Z'));

    expect(analysis.periods[0]).toMatchObject({ income: 0, expenses: 0, netCashFlow: 0, transactionCount: 2 });
  });
});
