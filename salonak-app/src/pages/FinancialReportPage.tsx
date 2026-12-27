import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, startOfWeek, endOfWeek } from 'date-fns';
import { ar as arLocale } from 'date-fns/locale';
import {
  Download, FileSpreadsheet, Calendar, TrendingUp, TrendingDown,
  DollarSign, Receipt, CreditCard, BarChart2, Filter, RefreshCw,
  ChevronDown, ChevronUp, Eye, AlertCircle, Search, Loader2
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { invoiceApi, expenseApi, accountApi, type InvoiceData, type ExpenseData, type AccountData } from '@/lib/ipc-api';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

type PeriodPreset = 'today' | 'week' | 'month' | 'custom';

interface FinancialSummary {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  totalInvoices: number;
  totalExpenseCount: number;
  voidedInvoices: number;
  voidedAmount: number;
  cashRevenue: number;
  otherRevenue: number;
}

interface DisplayInvoice extends InvoiceData {
  paymentMethods: string;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'نقدي',
  instapay: 'إنستاباي',
  vodafone_cash: 'فودافون كاش',
  bank: 'تحويل بنكي',
  card: 'بطاقة',
  other: 'أخرى',
};

const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  rent: 'إيجار',
  tools: 'أدوات',
  electricity: 'كهرباء',
  supplies: 'مستلزمات',
  salary: 'رواتب',
  marketing: 'تسويق',
  maintenance: 'صيانة',
  other: 'أخرى',
};

const formatCurrency = (amount: number) =>
  `${(amount || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م`;

const formatDate = (d: Date | string) =>
  format(new Date(d), 'yyyy/MM/dd', { locale: arLocale });

const formatDateTime = (d: Date | string) =>
  format(new Date(d), 'yyyy/MM/dd - hh:mm a', { locale: arLocale });

const FinancialReportPage: React.FC = () => {
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('month');
  const [startDate, setStartDate] = useState<Date>(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date>(endOfMonth(new Date()));

  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [expenses, setExpenses] = useState<ExpenseData[]>([]);
  const [accounts, setAccounts] = useState<AccountData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'invoices' | 'expenses' | 'summary'>('summary');
  const [expandedInvoice, setExpandedInvoice] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Helper: resolve account name from accountId
  const getAccountName = useCallback((accountId?: string): string => {
    if (!accountId) return 'غير محدد';
    const acc = accounts.find(a => (a as any).id === accountId || (a as any)._id === accountId);
    if (!acc) return 'حساب محذوف';
    const typeLabel: Record<string, string> = {
      cash: 'نقدي', instapay: 'إنستاباي',
      vodafone_cash: 'فودافون كاش', bank: 'بنك', card: 'بطاقة',
    };
    return `${acc.name} (${typeLabel[acc.type] || acc.type})`;
  }, [accounts]);

  const applyPreset = (preset: PeriodPreset) => {
    setPeriodPreset(preset);
    const now = new Date();
    switch (preset) {
      case 'today':
        setStartDate(startOfDay(now));
        setEndDate(endOfDay(now));
        break;
      case 'week':
        setStartDate(startOfWeek(now, { weekStartsOn: 6 }));
        setEndDate(endOfWeek(now, { weekStartsOn: 6 }));
        break;
      case 'month':
        setStartDate(startOfMonth(now));
        setEndDate(endOfMonth(now));
        break;
      case 'custom':
        break;
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const startStr = startDate.toISOString();
      const endStr = endOfDay(endDate).toISOString();

      const [invoiceRes, expenseRes, accountsRes] = await Promise.all([
        invoiceApi.getAllPages({ startDate: startStr, endDate: endStr }),
        expenseApi.getAllPages({ startDate: startStr, endDate: endStr }),
        accountApi.getAll(),
      ]);

      setInvoices((invoiceRes as any)?.data || []);
      setExpenses((expenseRes as any)?.data || []);
      setAccounts(Array.isArray(accountsRes) ? accountsRes : []);
    } catch (err: any) {
      console.error('Failed to load financial report:', err);
      setError(err?.message || 'فشل تحميل البيانات');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ─── Derived data ───────────────────────────────────────────────────────────
  const activeInvoices = useMemo(() => invoices.filter(i => !i.isVoided && !i.isDraft), [invoices]);
  const voidedInvoices = useMemo(() => invoices.filter(i => i.isVoided), [invoices]);

  const summary: FinancialSummary = useMemo(() => {
    const totalRevenue = activeInvoices.reduce((s, i) => s + (i.total || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);
    const voidedAmount = voidedInvoices.reduce((s, i) => s + (i.total || 0), 0);
    let cashRevenue = 0, otherRevenue = 0;

    for (const inv of activeInvoices) {
      const breakdown = inv.paymentBreakdown || inv.payment?.breakdown || [];
      for (const p of breakdown) {
        if (p.method === 'cash') cashRevenue += p.amount || 0;
        else otherRevenue += p.amount || 0;
      }
    }

    return {
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses,
      totalInvoices: activeInvoices.length,
      totalExpenseCount: expenses.length,
      voidedInvoices: voidedInvoices.length,
      voidedAmount,
      cashRevenue,
      otherRevenue,
    };
  }, [activeInvoices, expenses, voidedInvoices]);

  const filteredInvoices = useMemo(() => {
    if (!searchTerm) return invoices;
    const t = searchTerm.toLowerCase();
    return invoices.filter(
      i =>
        i.invoiceNumber?.toLowerCase().includes(t) ||
        i.customerName?.toLowerCase().includes(t) ||
        i.customerPhone?.includes(t),
    );
  }, [invoices, searchTerm]);

  const filteredExpenses = useMemo(() => {
    if (!searchTerm) return expenses;
    const t = searchTerm.toLowerCase();
    return expenses.filter(
      e =>
        e.description?.toLowerCase().includes(t) ||
        (EXPENSE_CATEGORY_LABELS[e.category] || '').toLowerCase().includes(t),
    );
  }, [expenses, searchTerm]);

  // Group expenses by category
  const expenseByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach(e => {
      map[e.category] = (map[e.category] || 0) + e.amount;
    });
    return map;
  }, [expenses]);

  // ──  // ─── Excel Export ────────────────────────────────────────────────────────────
  const exportToExcel = () => {
    const wb = XLSX.utils.book_new();

    // ─────────────────────────────────────────────────────────────────────────
    // HELPER: set column widths on a worksheet
    // ─────────────────────────────────────────────────────────────────────────
    const setCols = (ws: XLSX.WorkSheet, widths: number[]) => {
      ws['!cols'] = widths.map(w => ({ wch: w }));
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Collect ALL unique expense categories that actually appear in data
    // ─────────────────────────────────────────────────────────────────────────
    const allCategories = Array.from(new Set(expenses.map(e => e.category)));
    const totalExpensesAll = expenses.reduce((s, e) => s + e.amount, 0);

    // ─────────────────────────────────────────────────────────────────────────
    // SHEET 1 — الملخص
    // ─────────────────────────────────────────────────────────────────────────
    const summaryRows: any[][] = [
      ['تقرير مالي شامل — Salonak System'],
      ['الفترة', `${formatDate(startDate)} إلى ${formatDate(endDate)}`],
      [],
      ['📊 ملخص مالي', 'القيمة'],
      ['إجمالي الإيرادات (فواتير نشطة)', summary.totalRevenue],
      ['إجمالي المصروفات والسحوبات', summary.totalExpenses],
      ['صافي الربح / الخسارة', summary.netProfit],
      [],
      ['📄 الفواتير', ''],
      ['عدد الفواتير النشطة', summary.totalInvoices],
      ['عدد الفواتير الملغاة', summary.voidedInvoices],
      ['قيمة الفواتير الملغاة', summary.voidedAmount],
      ['إيرادات نقدية', summary.cashRevenue],
      ['إيرادات إلكترونية / تحويل', summary.otherRevenue],
      [],
      ['💸 ملخص المصروفات حسب الفئة', ''],
      ['الفئة', 'عدد البنود', 'الإجمالي', 'النسبة %'],
      ...allCategories.map(cat => {
        const catExpenses = expenses.filter(e => e.category === cat);
        const catTotal = catExpenses.reduce((s, e) => s + e.amount, 0);
        const pct = totalExpensesAll > 0 ? ((catTotal / totalExpensesAll) * 100).toFixed(1) + '%' : '0%';
        return [EXPENSE_CATEGORY_LABELS[cat] || cat, catExpenses.length, catTotal, pct];
      }),
      [],
      ['الإجمالي الكلي للمصروفات', expenses.length, totalExpensesAll, '100%'],
    ];

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    setCols(wsSummary, [35, 20, 18, 12]);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'الملخص');


    // ─────────────────────────────────────────────────────────────────────────
    // SHEET 2 — الفواتير (with per-method breakdown columns)
    // ─────────────────────────────────────────────────────────────────────────
    const invoiceHeaders = [
      'رقم الفاتورة', 'التاريخ', 'الوقت', 'العميل', 'رقم الهاتف',
      'الإجمالي الفرعي', 'الخصم', 'الإجمالي الكلي',
      'نقدي', 'إنستاباي', 'فودافون كاش', 'تحويل بنكي', 'بطاقة', 'أخرى',
      'الحالة', 'ملاحظات',
    ];

    const invoiceRows = invoices.map(inv => {
      const breakdown = inv.paymentBreakdown || inv.payment?.breakdown || [];
      const pmMap: Record<string, number> = { cash: 0, instapay: 0, vodafone_cash: 0, bank: 0, card: 0, other: 0 };
      breakdown.forEach(p => { pmMap[p.method] = (pmMap[p.method] || 0) + (p.amount || 0); });
      const dt = new Date(inv.createdAt);
      return [
        inv.invoiceNumber,
        format(dt, 'yyyy/MM/dd'),
        format(dt, 'hh:mm a'),
        inv.customerName || 'عميل نقدي',
        inv.customerPhone || '-',
        inv.subtotal,
        inv.discountAmount || 0,
        inv.total,
        pmMap.cash, pmMap.instapay, pmMap.vodafone_cash, pmMap.bank, pmMap.card, pmMap.other,
        inv.isVoided ? 'ملغاة' : inv.isDraft ? 'مسودة' : 'نشطة',
        inv.notes || '',
      ];
    });

    const wsInvoices = XLSX.utils.aoa_to_sheet([invoiceHeaders, ...invoiceRows]);
    setCols(wsInvoices, [14, 12, 10, 20, 14, 14, 10, 14, 10, 12, 14, 14, 10, 10, 10, 30]);
    XLSX.utils.book_append_sheet(wb, wsInvoices, 'الفواتير');

    // ─────────────────────────────────────────────────────────────────────────
    // SHEET 3 — تفاصيل بنود الفواتير
    // ─────────────────────────────────────────────────────────────────────────
    const itemHeaders = [
      'رقم الفاتورة', 'التاريخ', 'اسم البند', 'النوع',
      'الكمية', 'سعر الوحدة', 'الإجمالي', 'الموظف', 'العمولة',
    ];
    const itemRows: any[] = [];

    invoices.filter(i => !i.isVoided && !i.isDraft).forEach(inv => {
      const items = Array.isArray(inv.items) ? inv.items : [];
      items.forEach((item: any) => {
        itemRows.push([
          inv.invoiceNumber,
          format(new Date(inv.createdAt), 'yyyy/MM/dd'),
          item.name || '-',
          item.type === 'service' ? 'خدمة' : item.type === 'product' ? 'منتج' : item.type || '-',
          item.quantity || 1,
          item.price || 0,
          (item.price || 0) * (item.quantity || 1),
          item.employeeName || '-',
          item.commissionAmount || 0,
        ]);
      });
    });

    const wsItems = XLSX.utils.aoa_to_sheet([itemHeaders, ...itemRows]);
    setCols(wsItems, [14, 12, 25, 10, 8, 14, 14, 18, 12]);
    XLSX.utils.book_append_sheet(wb, wsItems, 'تفاصيل الفواتير');

    // ─────────────────────────────────────────────────────────────────────────
    // SHEET 4 — كل المصروفات مع Dummy Variables للفئة + عمود مصدر السحب
    // ─────────────────────────────────────────────────────────────────────────
    const expAllHeaders = [
      'التاريخ', 'الوصف', 'الفئة', 'المبلغ', 'تم السحب من', 'ملاحظات',
      ...allCategories.map(c => `فئة_${EXPENSE_CATEGORY_LABELS[c] || c}`),
    ];

    const expAllRows = expenses.map(e => {
      const dummyValues = allCategories.map(c => (e.category === c ? 1 : 0));
      return [
        formatDate(e.date),
        e.description,
        EXPENSE_CATEGORY_LABELS[e.category] || e.category,
        e.amount,
        getAccountName((e as any).accountId),   // ← مصدر السحب
        (e as any).notes || '',
        ...dummyValues,
      ];
    });

    // Summary at bottom of all-expenses sheet
    const expSummaryRows: any[][] = [
      [],
      ['═══ ملخص المصروفات ═══'],
      ['الفئة', 'عدد البنود', 'الإجمالي', 'النسبة %'],
      ...allCategories.map(cat => {
        const catExp = expenses.filter(e => e.category === cat);
        const catTotal = catExp.reduce((s, e) => s + e.amount, 0);
        const pct = totalExpensesAll > 0 ? ((catTotal / totalExpensesAll) * 100).toFixed(1) + '%' : '0%';
        return [EXPENSE_CATEGORY_LABELS[cat] || cat, catExp.length, catTotal, pct];
      }),
      ['الإجمالي', expenses.length, totalExpensesAll, '100%'],
    ];

    const wsExpAll = XLSX.utils.aoa_to_sheet([expAllHeaders, ...expAllRows, ...expSummaryRows]);
    setCols(wsExpAll, [12, 30, 15, 14, 22, 30, ...allCategories.map(() => 12)]);
    XLSX.utils.book_append_sheet(wb, wsExpAll, 'كل المصروفات');

    // ─────────────────────────────────────────────────────────────────────────
    // SHEETS 5+ — sheet منفصل لكل فئة مصروفات (مع مصدر السحب)
    // ─────────────────────────────────────────────────────────────────────────
    const perCatHeaders = ['التاريخ', 'الوصف', 'المبلغ', 'تم السحب من', 'ملاحظات'];

    allCategories.forEach(cat => {
      const catExpenses = expenses.filter(e => e.category === cat);
      if (catExpenses.length === 0) return;

      const catLabel = EXPENSE_CATEGORY_LABELS[cat] || cat;
      const catTotal = catExpenses.reduce((s, e) => s + e.amount, 0);

      const catRows = catExpenses.map(e => [
        formatDate(e.date),
        e.description,
        e.amount,
        getAccountName((e as any).accountId),   // ← مصدر السحب
        (e as any).notes || '',
      ]);

      const wsCat = XLSX.utils.aoa_to_sheet([
        perCatHeaders,
        ...catRows,
        [],
        ['الإجمالي', `(${catExpenses.length} بند)`, catTotal, '', ''],
      ]);
      setCols(wsCat, [12, 35, 14, 22, 35]);

      const sheetName = catLabel.length > 28 ? catLabel.slice(0, 28) : catLabel;
      XLSX.utils.book_append_sheet(wb, wsCat, sheetName);
    });

    // ─────────────────────────────────────────────────────────────────────────
    const filename = `تقرير_مالي_${format(startDate, 'yyyy-MM-dd')}_الى_${format(endDate, 'yyyy-MM-dd')}.xlsx`;
    XLSX.writeFile(wb, filename);
    toast.success(`✅ تم التصدير — ${4 + allCategories.length} ورقات عمل`);
  };

  // ─── UI helpers ──────────────────────────────────────────────────────────────
  const SummaryCard = ({
    label, value, icon: Icon, color, sub,
  }: { label: string; value: string; icon: React.ElementType; color: string; sub?: string }) => (
    <div
      className="rounded-2xl border border-border bg-card p-5 flex items-start gap-4"
      style={{ boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}
    >
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-muted-foreground font-medium mb-1">{label}</p>
        <p className="text-xl font-bold truncate">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );

  const getPaymentMethodsDisplay = (inv: InvoiceData) => {
    const breakdown = inv.paymentBreakdown || inv.payment?.breakdown || [];
    if (!breakdown.length) {
      return inv.paymentMethod ? PAYMENT_METHOD_LABELS[inv.paymentMethod] || inv.paymentMethod : '-';
    }
    return breakdown.map(p => `${PAYMENT_METHOD_LABELS[p.method] || p.method} (${p.amount?.toFixed(0)} ج.م)`).join(' • ');
  };

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      {/* ─── Header ─────────────────────────────────────────────────────────── */}
      <div className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
              <BarChart2 className="w-5 h-5 text-accent" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">التقرير المالي الشامل</h1>
              <p className="text-xs text-muted-foreground">
                {formatDate(startDate)} ← {formatDate(endDate)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              disabled={loading}
              className="gap-2 rounded-xl"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              تحديث
            </Button>
            <Button
              size="sm"
              onClick={exportToExcel}
              disabled={loading || (invoices.length === 0 && expenses.length === 0)}
              className="gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <FileSpreadsheet className="w-4 h-4" />
              تصدير Excel
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* ─── Date Filter ─────────────────────────────────────────────────── */}
        <div className="bg-card rounded-2xl border border-border p-5">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="w-4 h-4 text-accent" />
            <h2 className="font-semibold">تحديد الفترة الزمنية</h2>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {(['today', 'week', 'month', 'custom'] as PeriodPreset[]).map(p => (
              <button
                key={p}
                onClick={() => applyPreset(p)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  periodPreset === p
                    ? 'bg-accent text-accent-foreground shadow-sm'
                    : 'bg-muted hover:bg-muted/80 text-foreground'
                }`}
              >
                {p === 'today' ? 'اليوم' : p === 'week' ? 'هذا الأسبوع' : p === 'month' ? 'هذا الشهر' : 'مخصص'}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">من تاريخ</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start font-normal h-10 rounded-xl"
                    onClick={() => setPeriodPreset('custom')}
                  >
                    <Calendar className="ml-2 h-4 w-4" />
                    {format(startDate, 'yyyy/MM/dd')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={startDate}
                    onSelect={(d) => d && setStartDate(d)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">إلى تاريخ</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start font-normal h-10 rounded-xl"
                    onClick={() => setPeriodPreset('custom')}
                  >
                    <Calendar className="ml-2 h-4 w-4" />
                    {format(endDate, 'yyyy/MM/dd')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={endDate}
                    onSelect={(d) => d && setEndDate(d)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        {/* ─── Loading / Error states ────────────────────────────────────────── */}
        {loading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-accent" />
            <span className="mr-3 text-muted-foreground">جاري تحميل البيانات...</span>
          </div>
        )}

        {error && !loading && (
          <div className="bg-destructive/10 border border-destructive/30 rounded-2xl p-6 flex items-center gap-4">
            <AlertCircle className="w-6 h-6 text-destructive shrink-0" />
            <div>
              <p className="font-semibold text-destructive">فشل تحميل البيانات</p>
              <p className="text-sm text-muted-foreground mt-1">{error}</p>
            </div>
            <Button variant="outline" onClick={fetchData} className="mr-auto">
              إعادة المحاولة
            </Button>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* ─── Summary Cards ─────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <SummaryCard
                label="إجمالي الإيرادات"
                value={formatCurrency(summary.totalRevenue)}
                icon={TrendingUp}
                color="bg-emerald-500/10 text-emerald-600"
                sub={`${summary.totalInvoices} فاتورة`}
              />
              <SummaryCard
                label="إجمالي المصروفات"
                value={formatCurrency(summary.totalExpenses)}
                icon={TrendingDown}
                color="bg-red-500/10 text-red-600"
                sub={`${summary.totalExpenseCount} بند`}
              />
              <SummaryCard
                label="صافي الربح"
                value={formatCurrency(summary.netProfit)}
                icon={DollarSign}
                color={summary.netProfit >= 0 ? 'bg-accent/10 text-accent' : 'bg-orange-500/10 text-orange-600'}
              />
              <SummaryCard
                label="فواتير ملغاة"
                value={formatCurrency(summary.voidedAmount)}
                icon={Receipt}
                color="bg-gray-500/10 text-gray-500"
                sub={`${summary.voidedInvoices} فاتورة`}
              />
            </div>

            {/* Payment breakdown mini-cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">إيرادات نقدية</p>
                  <p className="font-bold text-lg">{formatCurrency(summary.cashRevenue)}</p>
                </div>
              </div>
              <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-purple-500/10 flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">إيرادات إلكترونية</p>
                  <p className="font-bold text-lg">{formatCurrency(summary.otherRevenue)}</p>
                </div>
              </div>
            </div>

            {/* ─── Tabs ─────────────────────────────────────────────────────── */}
            <div className="flex gap-1 bg-muted rounded-xl p-1 w-fit">
              {(['summary', 'invoices', 'expenses'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                    activeTab === tab
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab === 'summary' ? 'ملخص' : tab === 'invoices' ? `الفواتير (${invoices.length})` : `المصروفات (${expenses.length})`}
                </button>
              ))}
            </div>

            {/* ─── Search bar (for invoices & expenses tabs) ─────────────────── */}
            {activeTab !== 'summary' && (
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder={activeTab === 'invoices' ? 'ابحث برقم الفاتورة أو العميل...' : 'ابحث بالوصف أو الفئة...'}
                  className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>
            )}

            {/* ─── TAB: Summary ─────────────────────────────────────────────── */}
            {activeTab === 'summary' && (
              <div className="grid gap-4 md:grid-cols-2">
                {/* Expenses by category */}
                <div className="bg-card border border-border rounded-2xl p-5">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-red-500" />
                    المصروفات حسب الفئة
                  </h3>
                  {Object.keys(expenseByCategory).length === 0 ? (
                    <p className="text-muted-foreground text-sm text-center py-6">لا توجد مصروفات</p>
                  ) : (
                    <div className="space-y-3">
                      {Object.entries(expenseByCategory)
                        .sort((a, b) => b[1] - a[1])
                        .map(([cat, amt]) => {
                          const pct = summary.totalExpenses > 0 ? (amt / summary.totalExpenses) * 100 : 0;
                          return (
                            <div key={cat}>
                              <div className="flex justify-between text-sm mb-1">
                                <span className="font-medium">{EXPENSE_CATEGORY_LABELS[cat] || cat}</span>
                                <span className="text-muted-foreground">{formatCurrency(amt)}</span>
                              </div>
                              <div className="h-2 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-red-400 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Payment breakdown */}
                <div className="bg-card border border-border rounded-2xl p-5">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                    توزيع الإيرادات حسب طريقة الدفع
                  </h3>
                  {activeInvoices.length === 0 ? (
                    <p className="text-muted-foreground text-sm text-center py-6">لا توجد فواتير</p>
                  ) : (() => {
                    const pmMap: Record<string, number> = {};
                    activeInvoices.forEach(inv => {
                      const bd = inv.paymentBreakdown || inv.payment?.breakdown || [];
                      bd.forEach(p => { pmMap[p.method] = (pmMap[p.method] || 0) + (p.amount || 0); });
                    });
                    return (
                      <div className="space-y-3">
                        {Object.entries(pmMap)
                          .sort((a, b) => b[1] - a[1])
                          .map(([method, amt]) => {
                            const pct = summary.totalRevenue > 0 ? (amt / summary.totalRevenue) * 100 : 0;
                            return (
                              <div key={method}>
                                <div className="flex justify-between text-sm mb-1">
                                  <span className="font-medium">{PAYMENT_METHOD_LABELS[method] || method}</span>
                                  <span className="text-muted-foreground">{formatCurrency(amt)}</span>
                                </div>
                                <div className="h-2 rounded-full bg-muted overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-emerald-400 transition-all"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* ─── TAB: Invoices ────────────────────────────────────────────── */}
            {activeTab === 'invoices' && (
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <h3 className="font-semibold">
                    الفواتير ({filteredInvoices.length})&nbsp;
                    <span className="text-sm font-normal text-muted-foreground">
                      — إجمالي: {formatCurrency(activeInvoices.reduce((s, i) => s + i.total, 0))}
                    </span>
                  </h3>
                </div>

                {filteredInvoices.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground">
                    <Receipt className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>لا توجد فواتير في هذه الفترة</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-muted-foreground">
                        <tr>
                          <th className="text-right p-3 font-medium">رقم الفاتورة</th>
                          <th className="text-right p-3 font-medium">التاريخ</th>
                          <th className="text-right p-3 font-medium">العميل</th>
                          <th className="text-right p-3 font-medium">الإجمالي</th>
                          <th className="text-right p-3 font-medium">طريقة الدفع</th>
                          <th className="text-right p-3 font-medium">الحالة</th>
                          <th className="text-center p-3 font-medium">التفاصيل</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInvoices.map((inv, idx) => (
                          <React.Fragment key={inv.id}>
                            <tr
                              className={`border-b border-border/50 ${idx % 2 === 0 ? '' : 'bg-muted/20'} hover:bg-muted/40 transition-colors`}
                            >
                              <td className="p-3 font-mono font-semibold text-accent">{inv.invoiceNumber}</td>
                              <td className="p-3 text-muted-foreground">{formatDateTime(inv.createdAt)}</td>
                              <td className="p-3">{inv.customerName || 'عميل نقدي'}</td>
                              <td className="p-3 font-bold">{formatCurrency(inv.total)}</td>
                              <td className="p-3 text-muted-foreground">{getPaymentMethodsDisplay(inv)}</td>
                              <td className="p-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                    inv.isVoided
                                      ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                      : inv.isDraft
                                      ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                  }`}
                                >
                                  {inv.isVoided ? 'ملغاة' : inv.isDraft ? 'مسودة' : 'نشطة'}
                                </span>
                              </td>
                              <td className="p-3 text-center">
                                <button
                                  onClick={() => setExpandedInvoice(expandedInvoice === inv.id ? null : inv.id)}
                                  className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
                                >
                                  {expandedInvoice === inv.id
                                    ? <ChevronUp className="w-4 h-4" />
                                    : <ChevronDown className="w-4 h-4" />}
                                </button>
                              </td>
                            </tr>

                            {/* Expanded items row */}
                            {expandedInvoice === inv.id && (
                              <tr className="bg-muted/30">
                                <td colSpan={7} className="p-0">
                                  <div className="p-4 border-t border-border/50">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                                      بنود الفاتورة
                                    </p>
                                    <table className="w-full text-sm">
                                      <thead>
                                        <tr className="text-muted-foreground">
                                          <th className="text-right pb-2 font-medium">الاسم</th>
                                          <th className="text-right pb-2 font-medium">النوع</th>
                                          <th className="text-right pb-2 font-medium">الكمية</th>
                                          <th className="text-right pb-2 font-medium">السعر</th>
                                          <th className="text-right pb-2 font-medium">الإجمالي</th>
                                          <th className="text-right pb-2 font-medium">الموظف</th>
                                          <th className="text-right pb-2 font-medium">العمولة</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {(Array.isArray(inv.items) ? inv.items : []).map((item: any, i: number) => (
                                          <tr key={i} className="border-t border-border/30">
                                            <td className="py-1.5 font-medium">{item.name}</td>
                                            <td className="py-1.5 text-muted-foreground">
                                              {item.type === 'service' ? '🛠 خدمة' : item.type === 'product' ? '📦 منتج' : item.type}
                                            </td>
                                            <td className="py-1.5">{item.quantity || 1}</td>
                                            <td className="py-1.5">{formatCurrency(item.price || 0)}</td>
                                            <td className="py-1.5 font-semibold">{formatCurrency((item.price || 0) * (item.quantity || 1))}</td>
                                            <td className="py-1.5 text-muted-foreground">{item.employeeName || '-'}</td>
                                            <td className="py-1.5 text-purple-600">{item.commissionAmount ? formatCurrency(item.commissionAmount) : '-'}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>

                                    {/* Totals row */}
                                    <div className="mt-3 pt-3 border-t border-border/50 flex gap-6 text-sm">
                                      {inv.discountAmount > 0 && (
                                        <span>خصم: <strong className="text-red-500">-{formatCurrency(inv.discountAmount)}</strong></span>
                                      )}
                                      <span>الإجمالي: <strong>{formatCurrency(inv.total)}</strong></span>
                                      {inv.notes && <span className="text-muted-foreground">ملاحظات: {inv.notes}</span>}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ─── TAB: Expenses ────────────────────────────────────────────── */}
            {activeTab === 'expenses' && (
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-border">
                  <h3 className="font-semibold">
                    المصروفات والسحوبات ({filteredExpenses.length})&nbsp;
                    <span className="text-sm font-normal text-muted-foreground">
                      — إجمالي: {formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}
                    </span>
                  </h3>
                </div>

                {filteredExpenses.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground">
                    <TrendingDown className="w-12 h-12 mx-auto mb-3 opacity-20" />
                    <p>لا توجد مصروفات في هذه الفترة</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-muted-foreground">
                        <tr>
                          <th className="text-right p-3 font-medium">التاريخ</th>
                          <th className="text-right p-3 font-medium">الوصف</th>
                          <th className="text-right p-3 font-medium">الفئة</th>
                          <th className="text-right p-3 font-medium">المبلغ</th>
                          <th className="text-right p-3 font-medium">تم السحب من</th>
                          <th className="text-right p-3 font-medium">ملاحظات</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredExpenses.map((exp, idx) => (
                          <tr
                            key={(exp as any)._id || (exp as any).id}
                            className={`border-b border-border/50 ${idx % 2 === 0 ? '' : 'bg-muted/20'} hover:bg-muted/40 transition-colors`}
                          >
                            <td className="p-3 text-muted-foreground">{formatDate(exp.date)}</td>
                            <td className="p-3 font-medium">{exp.description}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">
                                {EXPENSE_CATEGORY_LABELS[exp.category] || exp.category}
                              </span>
                            </td>
                            <td className="p-3 font-bold text-red-600">{formatCurrency(exp.amount)}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                                {getAccountName((exp as any).accountId)}
                              </span>
                            </td>
                            <td className="p-3 text-muted-foreground">{(exp as any).notes || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-muted/50 font-bold">
                        <tr>
                          <td colSpan={3} className="p-3 text-right">الإجمالي</td>
                          <td className="p-3 text-red-600">{formatCurrency(filteredExpenses.reduce((s, e) => s + e.amount, 0))}</td>
                          <td /><td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ─── Export CTA ───────────────────────────────────────────────── */}
            <div className="flex justify-center pb-4">
              <button
                onClick={exportToExcel}
                disabled={invoices.length === 0 && expenses.length === 0}
                className="flex items-center gap-3 px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-base transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
              >
                <Download className="w-5 h-5" />
                تصدير التقرير الكامل (Excel)
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default FinancialReportPage;
