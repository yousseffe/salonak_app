import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format, startOfDay } from 'date-fns';
import { ar as arLocale } from 'date-fns/locale';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Smartphone,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { accountApi, deductionApi, employeeApi, expenseApi, invoiceApi } from '@/lib/ipc-api';
import { buildDailyRegister, type DailyRegister } from '@/lib/dailyRegister';
import { toLocalDateString } from '@/lib/localDate';
import { formatCurrency } from '@/lib/translations';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const CATEGORY_LABELS: Record<string, string> = {
  rent: 'إيجار',
  tools: 'أدوات',
  electricity: 'كهرباء',
  supplies: 'مستلزمات',
  salary: 'رواتب وسحوبات',
  marketing: 'تسويق',
  maintenance: 'صيانة',
  other: 'أخرى',
};

const ACCOUNT_STYLES: Record<string, { icon: typeof Wallet; tone: string }> = {
  cash: { icon: Banknote, tone: 'bg-emerald-50 text-emerald-600' },
  instapay: { icon: Smartphone, tone: 'bg-violet-50 text-violet-600' },
  vodafone_cash: { icon: Smartphone, tone: 'bg-rose-50 text-rose-600' },
  bank: { icon: Landmark, tone: 'bg-amber-50 text-amber-600' },
};

const timeOf = (value?: string | Date) => (value ? format(new Date(value), 'hh:mm a', { locale: arLocale }) : '—');

const EMPTY = buildDailyRegister({ invoices: [], expenses: [], accounts: [], deductions: [], employees: [], day: '' });

function EmptyState({ icon: Icon, text }: { icon: typeof Wallet; text: string }) {
  return (
    <div className="py-14 text-center text-muted-foreground">
      <Icon className="w-10 h-10 mx-auto mb-3 opacity-30" />
      <p className="text-sm font-bold">{text}</p>
    </div>
  );
}

export default function DailyRegisterPage() {
  const navigate = useNavigate();
  const [date, setDate] = useState(() => startOfDay(new Date()));
  const [data, setData] = useState<DailyRegister>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const latestRequest = useRef(0);

  const day = toLocalDateString(date);
  const isToday = day === toLocalDateString(new Date());

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    try {
      const range = { startDate: date.toISOString(), endDate: addDays(date, 1).toISOString() };
      const [invoices, expenses, accounts, deductions, employees] = await Promise.all([
        invoiceApi.getAllPages(range),
        expenseApi.getAllPages(range),
        accountApi.getAll(),
        deductionApi.getAll({ month: day.slice(0, 7) }),
        employeeApi.getAll(),
      ]);
      // A slower answer for a previously selected day must not replace this one.
      if (request !== latestRequest.current) return;
      setData(
        buildDailyRegister({
          invoices: invoices.data,
          expenses: expenses.data,
          accounts,
          deductions,
          employees: Array.isArray(employees) ? employees : (employees as any)?.data ?? [],
          day,
        }),
      );
    } catch (error) {
      if (request !== latestRequest.current) return;
      console.error('Failed to load the daily register:', error);
      setData(EMPTY);
      toast.error('تعذر تحميل بيانات اليومية');
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [date, day]);

  useEffect(() => {
    load();
  }, [load]);

  const query = search.trim().toLowerCase();
  const matches = (...fields: (string | undefined)[]) => !query || fields.some((f) => f?.toLowerCase().includes(query));
  const invoices = data.invoices.filter((i) => matches(i.number, i.customer, i.phone));
  const expenses = data.expenses.filter((e) => matches(e.description, e.notes, e.accountName));

  const longDate = format(date, 'EEEE d MMMM yyyy', { locale: arLocale });

  return (
    <div id="daily-register" className="space-y-6 pb-10" dir="rtl">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-3xl font-black text-foreground">اليومية الشاملة</h1>
          <p className="text-muted-foreground mt-1">{longDate}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl border bg-card p-1 shadow-sm">
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" title="اليوم السابق" onClick={() => setDate(addDays(date, -1))}>
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Input
              type="date"
              value={day}
              max={toLocalDateString(new Date())}
              onChange={(e) => e.target.value && setDate(new Date(`${e.target.value}T00:00:00`))}
              className="h-9 w-40 border-0 bg-transparent text-center font-bold focus-visible:ring-0"
            />
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl" title="اليوم التالي" disabled={isToday} onClick={() => setDate(addDays(date, 1))}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
          </div>
          <Button variant={isToday ? 'default' : 'outline'} className="h-11 rounded-2xl font-bold" onClick={() => setDate(startOfDay(new Date()))}>
            النهارده
          </Button>
          <Button variant="outline" size="icon" className="h-11 w-11 rounded-2xl" title="تحديث" onClick={load} disabled={loading}>
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </Button>
          <Button variant="outline" className="h-11 rounded-2xl gap-2 font-bold" onClick={() => window.print()} disabled={loading}>
            <Printer className="w-4 h-4" />
            طباعة
          </Button>
        </div>
      </div>

      <div className="hidden print:block text-center border-b pb-3">
        <h1 className="text-2xl font-black">يومية صالونك</h1>
        <p>{longDate}</p>
      </div>

      {/* Totals */}
      <section
        className={cn('grid grid-cols-1 lg:grid-cols-4 gap-px overflow-hidden rounded-3xl bg-white/10 shadow-xl print:shadow-none', loading && 'opacity-60')}
        style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
      >
        <div className="bg-primary text-primary-foreground p-6 lg:col-span-1">
          <p className="text-sm font-bold opacity-70">صافي اليوم</p>
          <p className={cn('mt-2 text-4xl font-black', data.net < 0 ? 'text-rose-400' : 'text-emerald-400')} dir="rtl">
            {formatCurrency(data.net)}
          </p>
          <p className="mt-2 text-xs opacity-60">الداخل ناقص الخارج</p>
        </div>
        {[
          { label: 'الداخل', value: formatCurrency(data.income), note: `${data.invoices.length} فاتورة`, icon: ArrowDownLeft },
          {
            label: 'الخارج',
            value: formatCurrency(data.spent),
            note: data.withdrawalsTotal > 0 ? `منها سحوبات ${formatCurrency(data.withdrawalsTotal)}` : `${data.expenses.length} مصروف`,
            icon: ArrowUpRight,
          },
          { label: 'متوسط الفاتورة', value: formatCurrency(data.averageInvoice), note: 'للعميل الواحد', icon: Receipt },
        ].map((stat) => (
          <div key={stat.label} className="bg-primary text-primary-foreground p-6">
            <div className="flex items-center gap-2 text-sm font-bold opacity-70">
              <stat.icon className="w-4 h-4" />
              {stat.label}
            </div>
            <p className="mt-2 text-2xl font-black">{stat.value}</p>
            <p className="mt-2 text-xs opacity-60">{stat.note}</p>
          </div>
        ))}
      </section>

      {/* Accounts */}
      <section>
        <h2 className="mb-3 text-sm font-black text-muted-foreground">حركة الخزنة والحسابات</h2>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {data.accounts.map((account) => {
            const { icon: Icon, tone } = ACCOUNT_STYLES[account.type] ?? { icon: Wallet, tone: 'bg-muted text-muted-foreground' };
            return (
              <div key={account.id} className="rounded-2xl border bg-card p-4 shadow-sm break-inside-avoid">
                <div className="flex items-center gap-2">
                  <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', tone)}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="font-bold text-sm">{account.name}</span>
                </div>
                <p className={cn('mt-3 text-2xl font-black', account.in - account.out < 0 && 'text-rose-600')}>
                  {formatCurrency(account.in - account.out)}
                </p>
                <div className="mt-2 flex justify-between border-t pt-2 text-xs font-bold">
                  <span className="text-emerald-600">داخل {formatCurrency(account.in)}</span>
                  <span className="text-rose-600">خارج {formatCurrency(account.out)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Details */}
      <Tabs defaultValue="invoices" className="print:hidden" dir="rtl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="h-12 rounded-2xl p-1">
            <TabsTrigger value="invoices" className="h-10 rounded-xl px-5 font-bold">الفواتير ({data.invoices.length})</TabsTrigger>
            <TabsTrigger value="expenses" className="h-10 rounded-xl px-5 font-bold">المصروفات ({data.expenses.length})</TabsTrigger>
            <TabsTrigger value="withdrawals" className="h-10 rounded-xl px-5 font-bold">سحوبات الصنايعية ({data.withdrawals.length})</TabsTrigger>
          </TabsList>
          <div className="relative w-64">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث في الفواتير والمصروفات" className="h-11 rounded-2xl bg-card pr-9" />
          </div>
        </div>

        <TabsContent value="invoices" className="mt-4 overflow-hidden rounded-2xl border bg-card shadow-sm">
          {invoices.length === 0 ? (
            <EmptyState icon={Receipt} text={query ? 'مفيش فواتير بالبحث ده' : 'مفيش فواتير في اليوم ده'} />
          ) : (
            <ul className="divide-y">
              {invoices.map((invoice) => (
                <li key={invoice.id}>
                  <button type="button" onClick={() => navigate(`/invoice/${invoice.id}`)} className="flex w-full items-center justify-between gap-4 p-4 text-right hover:bg-muted/50">
                    <div>
                      <p className="font-bold">
                        {invoice.customer} <span className="text-xs text-muted-foreground" dir="ltr">{invoice.number}</span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {timeOf(invoice.time)} • {invoice.itemsText} • {invoice.accountsText}
                      </p>
                    </div>
                    <span className="shrink-0 text-lg font-black text-emerald-600">{formatCurrency(invoice.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="expenses" className="mt-4 overflow-hidden rounded-2xl border bg-card shadow-sm">
          {expenses.length === 0 ? (
            <EmptyState icon={Wallet} text={query ? 'مفيش مصروفات بالبحث ده' : 'مفيش مصروفات في اليوم ده'} />
          ) : (
            <ul className="divide-y">
              {expenses.map((expense) => (
                <li key={expense.id} className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="font-bold">{expense.description}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {timeOf(expense.time)} • {CATEGORY_LABELS[expense.category] ?? expense.category} • من {expense.accountName}
                      {expense.notes ? ` • ${expense.notes}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-lg font-black text-rose-600">{formatCurrency(expense.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="withdrawals" className="mt-4 overflow-hidden rounded-2xl border bg-card shadow-sm">
          {data.withdrawals.length === 0 ? (
            <EmptyState icon={UserCheck} text="محدش من الصنايعية سحب في اليوم ده" />
          ) : (
            <ul className="divide-y">
              {data.withdrawals.map((row) => (
                <li key={row.employeeId}>
                  <button type="button" onClick={() => navigate(`/employees/${row.employeeId}`)} className="flex w-full items-center justify-between gap-4 p-4 text-right hover:bg-muted/50">
                    <div>
                      <p className="font-bold">{row.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">عدد مرات السحب: {row.count}</p>
                    </div>
                    <span className="shrink-0 text-lg font-black text-amber-600">{formatCurrency(row.amount)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <div className="flex gap-2 print:hidden">
        <Button className="rounded-xl gap-2 font-bold" onClick={() => navigate('/')}>
          <Plus className="w-4 h-4" />
          فاتورة جديدة
        </Button>
        <Button variant="outline" className="rounded-xl gap-2 font-bold" onClick={() => navigate('/expenses')}>
          <Plus className="w-4 h-4" />
          مصروف جديد
        </Button>
        <Button variant="outline" className="rounded-xl gap-2 font-bold" onClick={() => navigate('/employees')}>
          <UserCheck className="w-4 h-4" />
          سحب لصنايعي
        </Button>
      </div>

      {/* Printed lists: every section, whichever tab is open on screen */}
      <div className="hidden print:block space-y-5 text-sm">
        {[
          { title: 'الفواتير', rows: data.invoices.map((i) => [i.number, i.customer, i.accountsText, formatCurrency(i.amount)]) },
          { title: 'المصروفات', rows: data.expenses.map((e) => [timeOf(e.time), e.description, e.accountName, formatCurrency(e.amount)]) },
          { title: 'سحوبات الصنايعية', rows: data.withdrawals.map((w) => [w.name, `${w.count} مرة`, '', formatCurrency(w.amount)]) },
        ]
          .filter((table) => table.rows.length > 0)
          .map((table) => (
            <div key={table.title}>
              <h2 className="font-black mb-1">{table.title}</h2>
              <table className="w-full border-collapse">
                <tbody>
                  {table.rows.map((row, index) => (
                    <tr key={index} className="border-b break-inside-avoid">
                      {row.map((cell, i) => (
                        <td key={i} className="py-1">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </div>
  );
}
