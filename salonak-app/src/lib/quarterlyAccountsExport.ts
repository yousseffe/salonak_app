import * as XLSX from 'xlsx';

import type { Account, Transaction } from '@/types/account';

export interface AccountTransactionRecord {
  account: Account;
  transaction: Transaction;
}

export interface QuarterPeriod {
  key: string;
  label: string;
  start: Date;
  end: Date;
  income: number;
  expenses: number;
  netCashFlow: number;
  transactionCount: number;
}

export interface QuarterlyAccountAnalysis {
  periods: QuarterPeriod[];
  records: Array<AccountTransactionRecord & { date: Date }>;
}

const CURRENCY_FORMAT = '#,##0.00 "ج.م";[Red](#,##0.00 "ج.م");-';
const PERCENT_FORMAT = '0.0%;[Red](0.0%);-';
const DATE_FORMAT = 'yyyy-mm-dd';

const COLORS = {
  navy: '1E293B',
  slate: '475569',
  cyan: '0891B2',
  green: '059669',
  red: 'DC2626',
  amber: 'D97706',
  pale: 'F1F5F9',
  white: 'FFFFFF',
};

function getTransactionDate(transaction: Transaction): Date | null {
  const value = transaction.date || transaction.createdAt;
  const date = value instanceof Date ? new Date(value) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfQuarter(date: Date): Date {
  return new Date(date.getFullYear(), Math.floor(date.getMonth() / 3) * 3, 1);
}

function endOfQuarter(date: Date): Date {
  return new Date(date.getFullYear(), Math.floor(date.getMonth() / 3) * 3 + 3, 0, 23, 59, 59, 999);
}

function addQuarters(date: Date, count: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + count * 3, 1);
}

function dateOnly(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function quarterKey(date: Date): string {
  return `${date.getFullYear()}-Q${Math.floor(date.getMonth() / 3) + 1}`;
}

function quarterLabel(date: Date): string {
  return `${date.getFullYear()} - الربع ${['الأول', 'الثاني', 'الثالث', 'الرابع'][Math.floor(date.getMonth() / 3)]}`;
}

export function calculateQuarterlyAccountAnalysis(
  records: AccountTransactionRecord[],
  now = new Date(),
): QuarterlyAccountAnalysis {
  const normalizedRecords = records.flatMap((record) => {
    const date = getTransactionDate(record.transaction);
    const amount = Number(record.transaction.amount);
    if (!date || !Number.isFinite(amount) || amount < 0) return [];
    return [{ ...record, date }];
  });

  const earliestDate = normalizedRecords.reduce(
    (earliest, record) => record.date < earliest ? record.date : earliest,
    now,
  );
  const latestDate = normalizedRecords.reduce(
    (latest, record) => record.date > latest ? record.date : latest,
    now,
  );

  const periods: QuarterPeriod[] = [];
  let cursor = startOfQuarter(earliestDate);
  const finalQuarter = startOfQuarter(latestDate);

  while (cursor <= finalQuarter) {
    const start = new Date(cursor);
    const end = endOfQuarter(cursor);
    const periodRecords = normalizedRecords.filter((record) => record.date >= start && record.date <= end);
    const income = periodRecords
      .filter((record) => record.transaction.type === 'income')
      .reduce((sum, record) => sum + Number(record.transaction.amount), 0);
    const expenses = periodRecords
      .filter((record) => record.transaction.type === 'expense')
      .reduce((sum, record) => sum + Number(record.transaction.amount), 0);

    periods.push({
      key: quarterKey(start),
      label: quarterLabel(start),
      start,
      end,
      income,
      expenses,
      netCashFlow: income - expenses,
      transactionCount: periodRecords.length,
    });
    cursor = addQuarters(cursor, 1);
  }

  return { periods, records: normalizedRecords };
}

function setFormula(
  sheet: XLSX.WorkSheet,
  address: string,
  formula: string,
  numberFormat?: string,
  cachedValue: number | string = 0,
) {
  sheet[address] = {
    t: typeof cachedValue === 'string' ? 's' : 'n',
    f: formula,
    v: cachedValue,
    z: numberFormat,
  } as XLSX.CellObject;
}

function styleCell(cell: XLSX.CellObject | undefined, fill: string, color = COLORS.white, bold = true) {
  if (!cell) return;
  cell.s = {
    fill: { patternType: 'solid', fgColor: { rgb: fill } },
    font: { bold, color: { rgb: color } },
    alignment: { horizontal: 'center', vertical: 'center' },
  };
}

function styleHeaderRow(sheet: XLSX.WorkSheet, row: number, columnCount: number) {
  for (let column = 0; column < columnCount; column += 1) {
    styleCell(sheet[XLSX.utils.encode_cell({ r: row - 1, c: column })] as XLSX.CellObject, COLORS.navy);
  }
}

function applySheetDefaults(sheet: XLSX.WorkSheet, widths: number[], filterRange?: string) {
  sheet['!cols'] = widths.map((wch) => ({ wch }));
  sheet['!views'] = [{ RTL: true } as any];
  if (filterRange) sheet['!autofilter'] = { ref: filterRange };
}

function getAccountTypeLabel(type: Account['type']): string {
  const labels: Record<Account['type'], string> = {
    cash: 'نقدي',
    instapay: 'إنستاباي',
    vodafone_cash: 'فودافون كاش',
    bank: 'حساب بنكي',
    credit_card: 'بطاقة ائتمان',
    wallet: 'محفظة إلكترونية',
    other: 'أخرى',
  };
  return labels[type] || 'أخرى';
}

function getTransactionTypeLabel(type: Transaction['type']): string {
  if (type === 'income') return 'إيراد';
  if (type === 'expense') return 'مصروف';
  if (type === 'transfer') return 'تحويل';
  return 'تسوية';
}

export function exportQuarterlyAccountsReport(
  accounts: Account[],
  transactionRecords: AccountTransactionRecord[],
  fileName: string,
  now = new Date(),
) {
  const analysis = calculateQuarterlyAccountAnalysis(transactionRecords, now);
  const workbook = XLSX.utils.book_new();
  type WorkbookWithCalculationProperties = XLSX.WBProps & {
    CalcPr: {
      calcMode: 'auto';
      fullCalcOnLoad: boolean;
      forceFullCalc: boolean;
    };
  };
  workbook.Workbook = {
    ...(workbook.Workbook || {}),
    CalcPr: { calcMode: 'auto', fullCalcOnLoad: true, forceFullCalc: true },
    Views: [{ RTL: true } as any],
  } as WorkbookWithCalculationProperties;

  // Source ledger: one auditable row per real movement.
  const transactionRows = analysis.records
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map(({ account, transaction, date }) => [
      account.id,
      account.name,
      date,
      quarterLabel(date),
      getTransactionTypeLabel(transaction.type),
      Number(transaction.amount),
      null,
      transaction.description,
      transaction.invoiceNumber || '',
      transaction.reference?.type || '',
      transaction.reference?.id || '',
    ]);
  const movementsSheet = XLSX.utils.aoa_to_sheet([
    ['سجل الحركات المالية الفعلي'],
    ['مصدر التحليل: قيود دخل الفواتير والمصروفات والاسترجاعات المسجلة في الحسابات'],
    [],
    ['معرّف الحساب', 'اسم الحساب', 'تاريخ الحركة', 'الربع', 'نوع الحركة', 'المبلغ', 'الأثر على الرصيد', 'البيان', 'رقم الفاتورة', 'نوع المرجع', 'معرّف المرجع'],
    ...transactionRows,
  ]);
  movementsSheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } },
  ];
  const movementEndRow = Math.max(5, transactionRows.length + 4);
  for (let row = 5; row <= movementEndRow; row += 1) {
    if (movementsSheet[`F${row}`]) movementsSheet[`F${row}`].z = CURRENCY_FORMAT;
    if (movementsSheet[`C${row}`]) movementsSheet[`C${row}`].z = DATE_FORMAT;
    const record = analysis.records[row - 5];
    const signedAmount = record?.transaction.type === 'income'
      ? Number(record.transaction.amount)
      : record?.transaction.type === 'expense'
        ? -Number(record.transaction.amount)
        : 0;
    setFormula(movementsSheet, `G${row}`, `IF(E${row}="إيراد",F${row},IF(E${row}="مصروف",-F${row},0))`, CURRENCY_FORMAT, signedAmount);
  }
  styleCell(movementsSheet.A1 as XLSX.CellObject, COLORS.navy);
  styleCell(movementsSheet.A2 as XLSX.CellObject, COLORS.slate, COLORS.white, false);
  styleHeaderRow(movementsSheet, 4, 11);
  applySheetDefaults(movementsSheet, [38, 24, 14, 22, 14, 16, 18, 46, 16, 14, 38], `A4:K${movementEndRow}`);

  // Accounts reconciliation: current balances tie back to the exported ledger.
  const accountRows = accounts.map((account) => [
    account.id,
    account.name,
    getAccountTypeLabel(account.type),
    account.isActive ? 'نشط' : 'معطل',
    Number(account.balance),
    null,
    null,
    null,
    null,
  ]);
  const accountsSheet = XLSX.utils.aoa_to_sheet([
    ['مطابقة أرصدة الحسابات'],
    ['الرصيد الافتتاحي المستنتج = الرصيد الحالي - صافي جميع الحركات المسجلة'],
    [],
    ['معرّف الحساب', 'اسم الحساب', 'النوع', 'الحالة', 'الرصيد الحالي', 'الرصيد الافتتاحي المستنتج', 'إجمالي الإيرادات', 'إجمالي المصروفات', 'صافي الحركة'],
    ...accountRows,
  ]);
  accountsSheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
  ];
  accounts.forEach((_, index) => {
    const row = index + 5;
    const account = accounts[index];
    const accountRecords = analysis.records.filter((record) => record.account.id === account.id);
    const income = accountRecords.filter((record) => record.transaction.type === 'income').reduce((sum, record) => sum + Number(record.transaction.amount), 0);
    const expenses = accountRecords.filter((record) => record.transaction.type === 'expense').reduce((sum, record) => sum + Number(record.transaction.amount), 0);
    const net = income - expenses;
    setFormula(accountsSheet, `G${row}`, `SUMIFS('الحركات'!$F$5:$F$${movementEndRow},'الحركات'!$A$5:$A$${movementEndRow},A${row},'الحركات'!$E$5:$E$${movementEndRow},"إيراد")`, CURRENCY_FORMAT, income);
    setFormula(accountsSheet, `H${row}`, `SUMIFS('الحركات'!$F$5:$F$${movementEndRow},'الحركات'!$A$5:$A$${movementEndRow},A${row},'الحركات'!$E$5:$E$${movementEndRow},"مصروف")`, CURRENCY_FORMAT, expenses);
    setFormula(accountsSheet, `I${row}`, `G${row}-H${row}`, CURRENCY_FORMAT, net);
    setFormula(accountsSheet, `F${row}`, `E${row}-I${row}`, CURRENCY_FORMAT, Number(account.balance) - net);
    accountsSheet[`E${row}`].z = CURRENCY_FORMAT;
  });
  styleCell(accountsSheet.A1 as XLSX.CellObject, COLORS.navy);
  styleCell(accountsSheet.A2 as XLSX.CellObject, COLORS.slate, COLORS.white, false);
  styleHeaderRow(accountsSheet, 4, 9);
  applySheetDefaults(accountsSheet, [38, 24, 18, 12, 18, 24, 18, 18, 18], `A4:I${Math.max(4, accounts.length + 4)}`);

  // Quarterly summary with formula-driven KPIs and quarter-over-quarter comparisons.
  const summaryRows = analysis.periods.map((period) => [
    period.label,
    period.start,
    dateOnly(period.end),
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    period.key === quarterKey(now) ? 'ربع حالي (غير مكتمل)' : 'ربع مغلق',
  ]);
  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['التحليل المالي الربع سنوي'],
    ['تاريخ التقرير', now, 'من', analysis.periods[0]?.label || '-', 'إلى', analysis.periods.at(-1)?.label || '-'],
    [],
    ['إجمالي الإيرادات', null, 'إجمالي المصروفات', null, 'صافي التدفق النقدي', null, 'إجمالي الرصيد الحالي', null, 'عدد الحركات', null],
    [],
    ['طريقة الحساب', 'الإيرادات = قيود الفواتير | المصروفات = السحوبات والاسترجاعات | صافي التدفق = الإيرادات - المصروفات'],
    [],
    ['الفترة', 'من', 'إلى', 'الإيرادات', 'المصروفات', 'صافي التدفق', 'هامش التدفق', 'نمو الإيرادات', 'نمو المصروفات', 'تغير صافي التدفق', 'عدد الحركات', 'متوسط حركة الإيراد', 'حالة الفترة'],
    ...summaryRows,
  ]);
  summarySheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
    { s: { r: 5, c: 1 }, e: { r: 5, c: 12 } },
  ];
  const summaryStartRow = 9;
  const summaryEndRow = summaryStartRow + analysis.periods.length - 1;
  const totalIncome = analysis.periods.reduce((sum, period) => sum + period.income, 0);
  const totalExpenses = analysis.periods.reduce((sum, period) => sum + period.expenses, 0);
  const totalBalance = accounts.reduce((sum, account) => sum + Number(account.balance), 0);
  const totalTransactions = analysis.periods.reduce((sum, period) => sum + period.transactionCount, 0);
  setFormula(summarySheet, 'B4', `SUM(D${summaryStartRow}:D${summaryEndRow})`, CURRENCY_FORMAT, totalIncome);
  setFormula(summarySheet, 'D4', `SUM(E${summaryStartRow}:E${summaryEndRow})`, CURRENCY_FORMAT, totalExpenses);
  setFormula(summarySheet, 'F4', 'B4-D4', CURRENCY_FORMAT, totalIncome - totalExpenses);
  setFormula(summarySheet, 'H4', `SUM('الحسابات'!E5:E${Math.max(5, accounts.length + 4)})`, CURRENCY_FORMAT, totalBalance);
  setFormula(summarySheet, 'J4', `SUM(K${summaryStartRow}:K${summaryEndRow})`, '#,##0', totalTransactions);
  summarySheet.B2.z = 'yyyy-mm-dd hh:mm';
  analysis.periods.forEach((period, index) => {
    const row = summaryStartRow + index;
    const priorPeriod = analysis.periods[index - 1];
    const incomeMovements = analysis.records.filter((record) => record.date >= period.start && record.date <= period.end && record.transaction.type === 'income').length;
    const margin = period.income === 0 ? 0 : period.netCashFlow / period.income;
    const incomeGrowth = priorPeriod?.income ? period.income / priorPeriod.income - 1 : 0;
    const expenseGrowth = priorPeriod?.expenses ? period.expenses / priorPeriod.expenses - 1 : 0;
    setFormula(summarySheet, `D${row}`, `SUMIFS('الحركات'!$F$5:$F$${movementEndRow},'الحركات'!$C$5:$C$${movementEndRow},">="&B${row},'الحركات'!$C$5:$C$${movementEndRow},"<"&(C${row}+1),'الحركات'!$E$5:$E$${movementEndRow},"إيراد")`, CURRENCY_FORMAT, period.income);
    setFormula(summarySheet, `E${row}`, `SUMIFS('الحركات'!$F$5:$F$${movementEndRow},'الحركات'!$C$5:$C$${movementEndRow},">="&B${row},'الحركات'!$C$5:$C$${movementEndRow},"<"&(C${row}+1),'الحركات'!$E$5:$E$${movementEndRow},"مصروف")`, CURRENCY_FORMAT, period.expenses);
    setFormula(summarySheet, `F${row}`, `D${row}-E${row}`, CURRENCY_FORMAT, period.netCashFlow);
    setFormula(summarySheet, `G${row}`, `IFERROR(F${row}/D${row},0)`, PERCENT_FORMAT, margin);
    setFormula(summarySheet, `H${row}`, index === 0 ? '""' : `IFERROR(D${row}/D${row - 1}-1,0)`, PERCENT_FORMAT, index === 0 ? '' : incomeGrowth);
    setFormula(summarySheet, `I${row}`, index === 0 ? '""' : `IFERROR(E${row}/E${row - 1}-1,0)`, PERCENT_FORMAT, index === 0 ? '' : expenseGrowth);
    setFormula(summarySheet, `J${row}`, index === 0 ? '""' : `F${row}-F${row - 1}`, CURRENCY_FORMAT, index === 0 ? '' : period.netCashFlow - priorPeriod.netCashFlow);
    setFormula(summarySheet, `K${row}`, `COUNTIFS('الحركات'!$C$5:$C$${movementEndRow},">="&B${row},'الحركات'!$C$5:$C$${movementEndRow},"<"&(C${row}+1))`, '#,##0', period.transactionCount);
    setFormula(summarySheet, `L${row}`, `IFERROR(D${row}/COUNTIFS('الحركات'!$C$5:$C$${movementEndRow},">="&B${row},'الحركات'!$C$5:$C$${movementEndRow},"<"&(C${row}+1),'الحركات'!$E$5:$E$${movementEndRow},"إيراد"),0)`, CURRENCY_FORMAT, incomeMovements ? period.income / incomeMovements : 0);
    summarySheet[`B${row}`].z = DATE_FORMAT;
    summarySheet[`C${row}`].z = DATE_FORMAT;
  });
  styleCell(summarySheet.A1 as XLSX.CellObject, COLORS.navy);
  styleHeaderRow(summarySheet, 8, 13);
  ['A4', 'C4', 'E4', 'G4', 'I4'].forEach((cell) => styleCell(summarySheet[cell] as XLSX.CellObject, COLORS.slate));
  ['B4', 'D4', 'F4', 'H4', 'J4'].forEach((cell) => styleCell(summarySheet[cell] as XLSX.CellObject, COLORS.cyan));
  applySheetDefaults(summarySheet, [24, 14, 14, 18, 18, 18, 16, 16, 16, 20, 15, 20, 23], `A8:M${summaryEndRow}`);

  // Per-account quarterly roll-forward.
  const accountQuarterRows: any[][] = [];
  const accountQuarterMetadata: Array<{
    account: Account;
    firstForAccount: boolean;
    accountSourceRow: number;
    openingBalance: number;
    income: number;
    expenses: number;
    net: number;
    closingBalance: number;
    transactionCount: number;
  }> = [];
  accounts.forEach((account, accountIndex) => {
    const accountStart = startOfQuarter(account.createdAt || analysis.periods[0].start);
    const eligiblePeriods = analysis.periods.filter((period) => period.end >= accountStart);
    const allAccountRecords = analysis.records.filter((record) => record.account.id === account.id);
    const totalAccountNet = allAccountRecords.reduce((sum, record) => {
      if (record.transaction.type === 'income') return sum + Number(record.transaction.amount);
      if (record.transaction.type === 'expense') return sum - Number(record.transaction.amount);
      return sum;
    }, 0);
    let runningBalance = Number(account.balance) - totalAccountNet;
    eligiblePeriods.forEach((period, periodIndex) => {
      const periodRecords = allAccountRecords.filter((record) => record.date >= period.start && record.date <= period.end);
      const income = periodRecords.filter((record) => record.transaction.type === 'income').reduce((sum, record) => sum + Number(record.transaction.amount), 0);
      const expenses = periodRecords.filter((record) => record.transaction.type === 'expense').reduce((sum, record) => sum + Number(record.transaction.amount), 0);
      const net = income - expenses;
      const openingBalance = runningBalance;
      const closingBalance = openingBalance + net;
      accountQuarterRows.push([
        account.name,
        period.label,
        period.start,
        dateOnly(period.end),
        null,
        null,
        null,
        null,
        null,
        null,
        account.id,
      ]);
      accountQuarterMetadata.push({
        account,
        firstForAccount: periodIndex === 0,
        accountSourceRow: accountIndex + 5,
        openingBalance,
        income,
        expenses,
        net,
        closingBalance,
        transactionCount: periodRecords.length,
      });
      runningBalance = closingBalance;
    });
  });
  const accountQuarterSheet = XLSX.utils.aoa_to_sheet([
    ['تحليل الأرباع حسب الحساب'],
    ['الأرصدة تتحرك ربعًا بعد ربع وتُطابق الرصيد الحالي في آخر فترة'],
    [],
    ['الحساب', 'الفترة', 'من', 'إلى', 'رصيد أول الفترة', 'الإيرادات', 'المصروفات', 'صافي التدفق', 'رصيد آخر الفترة', 'عدد الحركات', 'معرّف الحساب'],
    ...accountQuarterRows,
  ]);
  accountQuarterSheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } },
  ];
  accountQuarterMetadata.forEach((metadata, index) => {
    const row = index + 5;
    setFormula(accountQuarterSheet, `E${row}`, metadata.firstForAccount ? `'الحسابات'!F${metadata.accountSourceRow}` : `I${row - 1}`, CURRENCY_FORMAT, metadata.openingBalance);
    setFormula(accountQuarterSheet, `F${row}`, `SUMIFS('الحركات'!$F$5:$F$${movementEndRow},'الحركات'!$A$5:$A$${movementEndRow},K${row},'الحركات'!$C$5:$C$${movementEndRow},">="&C${row},'الحركات'!$C$5:$C$${movementEndRow},"<"&(D${row}+1),'الحركات'!$E$5:$E$${movementEndRow},"إيراد")`, CURRENCY_FORMAT, metadata.income);
    setFormula(accountQuarterSheet, `G${row}`, `SUMIFS('الحركات'!$F$5:$F$${movementEndRow},'الحركات'!$A$5:$A$${movementEndRow},K${row},'الحركات'!$C$5:$C$${movementEndRow},">="&C${row},'الحركات'!$C$5:$C$${movementEndRow},"<"&(D${row}+1),'الحركات'!$E$5:$E$${movementEndRow},"مصروف")`, CURRENCY_FORMAT, metadata.expenses);
    setFormula(accountQuarterSheet, `H${row}`, `F${row}-G${row}`, CURRENCY_FORMAT, metadata.net);
    setFormula(accountQuarterSheet, `I${row}`, `E${row}+H${row}`, CURRENCY_FORMAT, metadata.closingBalance);
    setFormula(accountQuarterSheet, `J${row}`, `COUNTIFS('الحركات'!$A$5:$A$${movementEndRow},K${row},'الحركات'!$C$5:$C$${movementEndRow},">="&C${row},'الحركات'!$C$5:$C$${movementEndRow},"<"&(D${row}+1))`, '#,##0', metadata.transactionCount);
    accountQuarterSheet[`C${row}`].z = DATE_FORMAT;
    accountQuarterSheet[`D${row}`].z = DATE_FORMAT;
  });
  styleCell(accountQuarterSheet.A1 as XLSX.CellObject, COLORS.navy);
  styleCell(accountQuarterSheet.A2 as XLSX.CellObject, COLORS.slate, COLORS.white, false);
  styleHeaderRow(accountQuarterSheet, 4, 11);
  applySheetDefaults(accountQuarterSheet, [24, 22, 14, 14, 18, 18, 18, 18, 18, 15, 5], `A4:K${Math.max(4, accountQuarterRows.length + 4)}`);
  accountQuarterSheet['!cols']![10] = { hidden: true };

  // Put the decision-facing sheets first, source sheets after them.
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'الملخص الربع سنوي');
  XLSX.utils.book_append_sheet(workbook, accountQuarterSheet, 'تحليل الحسابات');
  XLSX.utils.book_append_sheet(workbook, accountsSheet, 'الحسابات');
  XLSX.utils.book_append_sheet(workbook, movementsSheet, 'الحركات');

  XLSX.writeFile(workbook, `${fileName}.xlsx`, { compression: true });

  return analysis;
}
