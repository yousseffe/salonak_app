/** Turns one day's raw records into the numbers shown on the daily register. */

interface Input {
  invoices: any[];
  expenses: any[];
  accounts: any[];
  deductions: any[];
  employees: any[];
  day: string;
}

const idOf = (record: any): string => record?.id || record?._id;
const money = (value: unknown) => Number(value) || 0;
const round = (value: number) => Math.round(value * 100) / 100;

export function buildDailyRegister({ invoices, expenses, accounts, deductions, employees, day }: Input) {
  const rows = new Map<string, { id: string; name: string; type: string; in: number; out: number }>(
    accounts.map((a) => [idOf(a), { id: idOf(a), name: a.name, type: a.type, in: 0, out: 0 }]),
  );
  // Money is matched to its account; old records without one fall back to the payment type.
  const rowFor = (accountId?: string, method?: string) => {
    const found =
      (accountId && rows.get(accountId)) || (method && [...rows.values()].find((r) => r.type === method));
    if (found) return found;
    if (!rows.has('unassigned')) rows.set('unassigned', { id: 'unassigned', name: 'بدون حساب', type: 'other', in: 0, out: 0 });
    return rows.get('unassigned')!;
  };

  const sales = invoices
    .filter((invoice) => !invoice.isVoided && !invoice.isDraft)
    .map((invoice) => {
      const breakdown: any[] = invoice.payment?.breakdown?.length ? invoice.payment.breakdown : invoice.paymentBreakdown || [];
      const payments = breakdown.length
        ? breakdown
        : [{ method: invoice.paymentMethod || 'cash', amount: invoice.total }];
      const names: string[] = [];
      let amount = 0;
      for (const payment of payments) {
        const row = rowFor(payment.accountId, payment.method);
        row.in += money(payment.amount);
        amount += money(payment.amount);
        if (!names.includes(row.name)) names.push(row.name);
      }
      return {
        id: idOf(invoice),
        number: String(invoice.invoiceNumber ?? ''),
        customer: invoice.customerName || 'عميل نقدي',
        phone: invoice.customerPhone as string | undefined,
        time: invoice.createdAt,
        itemsText: (invoice.items || []).map((item: any) => item.name).filter(Boolean).join('، '),
        accountsText: names.join(' + '),
        amount: round(amount),
      };
    });

  const spending = expenses.map((expense) => {
    const row = rowFor(expense.accountId);
    row.out += money(expense.amount);
    return {
      id: idOf(expense),
      description: expense.description || 'مصروف',
      category: String(expense.category),
      notes: expense.notes as string | undefined,
      time: expense.date || expense.createdAt,
      accountName: row.name,
      amount: money(expense.amount),
    };
  });

  const employeeNames = new Map(employees.map((e) => [idOf(e), e.name]));
  const byEmployee = new Map<string, { employeeId: string; name: string; amount: number; count: number }>();
  for (const deduction of deductions) {
    if (deduction.type !== 'withdrawal' || String(deduction.date).slice(0, 10) !== day) continue;
    const entry = byEmployee.get(deduction.employeeId) ?? {
      employeeId: deduction.employeeId,
      name: employeeNames.get(deduction.employeeId) || 'موظف محذوف',
      amount: 0,
      count: 0,
    };
    entry.amount += money(deduction.amount);
    entry.count += 1;
    byEmployee.set(deduction.employeeId, entry);
  }
  const withdrawals = [...byEmployee.values()].sort((a, b) => b.amount - a.amount);

  const income = round(sales.reduce((sum, s) => sum + s.amount, 0));
  // Withdrawals paid from an account are already expenses, so they are not added again.
  const spent = round(spending.reduce((sum, s) => sum + s.amount, 0));

  return {
    invoices: sales,
    expenses: spending,
    withdrawals,
    accounts: [...rows.values()].map((r) => ({ ...r, in: round(r.in), out: round(r.out) })),
    income,
    spent,
    net: round(income - spent),
    withdrawalsTotal: round(withdrawals.reduce((sum, w) => sum + w.amount, 0)),
    averageInvoice: sales.length ? round(income / sales.length) : 0,
  };
}

export type DailyRegister = ReturnType<typeof buildDailyRegister>;
