import { toLocalDateString } from '@/lib/localDate';
import React, { useState, useEffect, useMemo } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useAccounts } from '@/contexts/AccountsContext';
import { Account, Transaction } from '@/types/account';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { formatCurrency } from '@/lib/translations';
import {
  Wallet,
  Smartphone,
  CreditCard,
  Banknote,
  History,
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  Search,
  Filter,
  Calendar,
  TrendingUp,
  Download,
  Plus,
  Pencil,
  Trash2,
  X,
  RotateCcw,
  MinusCircle,
  Loader2
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { format } from 'date-fns';
import { arSA } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

import { exportQuarterlyAccountsReport } from '@/lib/quarterlyAccountsExport';
import { toast } from 'sonner';

const AccountsPage = () => {
  const { accounts, getAccountTransactions, isLoading, refetch, getTotalBalance, addAccount, updateAccount, deleteAccount } = useAccounts();
  const confirm = useConfirm();
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'income' | 'expense'>('all');
  const [exporting, setExporting] = useState(false);

  // Modal States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'cash' as Account['type'],
    balance: 0,
    isActive: true
  });
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    const fetchTransactions = async () => {
      if (selectedAccount) {
        setTransactionsLoading(true);
        try {
          const filters: any = {};
          if (startDate) filters.startDate = startDate;
          if (endDate) filters.endDate = endDate;

          const data = await getAccountTransactions(selectedAccount.id, filters);
          setTransactions(data || []);
        } catch (error) {
          console.error("Failed to fetch transactions", error);
          setTransactions([]);
        } finally {
          setTransactionsLoading(false);
        }
      }
    };

    if (selectedAccount) {
      fetchTransactions();
    }
  }, [selectedAccount, getAccountTransactions, startDate, endDate]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      const matchesSearch = tx.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tx.amount.toString().includes(searchQuery);
      const matchesTab = activeTab === 'all' ||
        (activeTab === 'income' && tx.type === 'income') ||
        (activeTab === 'expense' && tx.type === 'expense');
      return matchesSearch && matchesTab;
    });
  }, [transactions, searchQuery, activeTab]);

  const getAccountIcon = (type: string) => {
    switch (type) {
      case 'cash': return <Banknote className="w-6 h-6" />;
      case 'instapay': return <Smartphone className="w-6 h-6" />;
      case 'vodafone_cash': return <CreditCard className="w-6 h-6" />;
      case 'bank': return <Landmark className="w-6 h-6" />;
      default: return <Wallet className="w-6 h-6" />;
    }
  };

  const getAccountColor = (type: string) => {
    switch (type) {
      case 'cash': return 'from-emerald-500 to-teal-600 bg-emerald-50 text-emerald-600 border-emerald-200';
      case 'instapay': return 'from-purple-500 to-indigo-600 bg-purple-50 text-purple-600 border-purple-200';
      case 'vodafone_cash': return 'from-rose-500 to-red-600 bg-rose-50 text-rose-600 border-rose-200';
      case 'bank': return 'from-amber-500 to-orange-600 bg-amber-50 text-amber-600 border-amber-200';
      default: return 'from-blue-500 to-sky-600 bg-blue-50 text-blue-600 border-blue-200';
    }
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormData({ name: '', type: 'cash', balance: 0, isActive: true });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (e: React.MouseEvent, account: Account) => {
    e.stopPropagation();
    setEditingId(account.id);
    setFormData({
      name: account.name,
      type: account.type,
      balance: account.balance,
      isActive: account.isActive
    });
    setIsFormOpen(true);
  };

  const startDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذا الحساب؟', title: 'حذف حساب', confirmText: 'حذف', variant: 'danger' });
    if (confirmed) {
      await deleteAccount(id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!Number.isFinite(formData.balance) || formData.balance < 0) {
      toast.error('الرصيد يجب أن يكون رقماً موجباً أو صفراً');
      return;
    }

    setFormLoading(true);
    try {
      if (editingId) {
        await updateAccount(editingId, {
          ...formData,
          adjustmentReason: `تسوية يدوية لرصيد الحساب إلى ${formData.balance.toFixed(2)} ج.م`,
        });
      } else {
        await addAccount(formData as any);
      }
      setIsFormOpen(false);
    } catch (error) {
      console.error(error);
    } finally {
      setFormLoading(false);
    }
  };

  const handleResetBalance = async (e: React.MouseEvent, account: Account) => {
    e.stopPropagation();

    if (account.balance <= 0) {
      toast.info('رصيد الحساب صفر بالفعل');
      return;
    }

    const confirmed = await confirm({
      title: 'تصفير رصيد الحساب',
      message: `سيتم تصفير رصيد "${account.name}" وتسجيل حركة سحب بقيمة ${formatCurrency(account.balance)}. هل تريد المتابعة؟`,
      confirmText: 'تصفير الرصيد',
      variant: 'danger',
    });

    if (!confirmed) return;

    try {
      await updateAccount(account.id, {
        balance: 0,
        adjustmentReason: `تصفير يدوي لرصيد الحساب (${account.name})`,
      });
    } catch (error) {
      console.error('Failed to reset account balance', error);
    }
  };



  const handleExport = async () => {
    if (accounts.length === 0) {
      toast.error('لا توجد حسابات لتصديرها');
      return;
    }

    setExporting(true);
    try {
      const transactionsByAccount = await Promise.all(
        accounts.map(async (account) => ({
          account,
          transactions: await getAccountTransactions(account.id, {}),
        })),
      );
      const records = transactionsByAccount.flatMap(({ account, transactions: accountTransactions }) =>
        accountTransactions.map((transaction) => ({ account, transaction })),
      );

      exportQuarterlyAccountsReport(
        accounts,
        records,
        `Quarterly_Accounts_Report_${toLocalDateString()}`,
      );
      toast.success('تم تصدير التحليل الربع سنوي بنجاح');
    } catch (error) {
      console.error('Failed to export quarterly accounts report', error);
      toast.error('تعذر تحميل كل الحركات المالية. لم يتم إنشاء تقرير ناقص.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-8 text-white shadow-2xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent/10 rounded-full blur-3xl -mr-32 -mt-32 animate-pulse" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/10 rounded-full blur-2xl -ml-24 -mb-24" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-accent/20 p-2 rounded-xl backdrop-blur-md">
                <Landmark className="w-6 h-6 text-accent" />
              </div>
              <h1 className="text-3xl font-black tracking-tight tracking-wide">الخزينة والحسابات المالية</h1>
            </div>
            <p className="text-slate-300 font-medium">إدارة ومراقبة كافة المعاملات المالية والتدفقات النقدية</p>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-6 border border-white/10 shadow-inner flex items-center gap-6">
              <div className="text-right">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">إجمالي الرصيد المتاح</p>
                <div className="text-3xl font-black text-accent drop-shadow-sm">
                  {formatCurrency(getTotalBalance())}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-accent to-accent/50 flex items-center justify-center shadow-lg shadow-accent/20">
                <TrendingUp className="w-6 h-6 text-slate-900" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2 px-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">الحسابات النشطة</h2>
        </div>
        <Button onClick={handleOpenCreate} className="gap-2 bg-accent hover:bg-accent/90 text-slate-900 font-bold">
          <Plus className="w-4 h-4" />
          إضافة حساب جديد
        </Button>
      </div>

      {/* Accounts Grid */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-48 rounded-[2rem] bg-muted animate-pulse border-2 border-dashed border-muted-foreground/10" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {accounts.map((account) => (
              <Card
                key={account.id}
                className="group relative overflow-hidden cursor-pointer rounded-[2rem] border-0 bg-white shadow-xl hover:shadow-2xl transition-all duration-500 hover:-translate-y-2"
                onClick={() => setSelectedAccount(account)}
              >
                <div className={cn("absolute top-0 right-0 w-32 h-32 opacity-5 rounded-full -mr-16 -mt-16 transition-all duration-500 group-hover:scale-150 bg-gradient-to-br", getAccountColor(account.type))} />

                <div className="absolute top-4 left-4 flex gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity z-10">
                  <Button variant="ghost" size="icon" className="h-8 w-8 bg-white/50 hover:bg-white rounded-full text-slate-600" onClick={(e) => handleOpenEdit(e, account)}>
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="تصفير الرصيد"
                    disabled={account.balance <= 0}
                    className="h-8 w-8 bg-white/50 hover:bg-amber-50 rounded-full text-amber-600 hover:text-amber-700 disabled:opacity-40"
                    onClick={(e) => handleResetBalance(e, account)}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 bg-white/50 hover:bg-red-50 rounded-full text-red-500 hover:text-red-600" onClick={(e) => startDelete(e, account.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                <CardHeader className="p-6 pb-2">
                  <div className="flex items-center justify-between mb-4">
                    <div className={cn("p-4 rounded-2xl shadow-lg shadow-black/5 group-hover:scale-110 transition-transform duration-500",
                      getAccountColor(account.type).split(' ').slice(2).join(' '))}>
                      {getAccountIcon(account.type)}
                    </div>
                    <Badge variant="outline" className={cn("rounded-full px-3 py-1 bg-slate-50 border-slate-200 text-[10px] font-black uppercase tracking-tighter", !account.isActive && "bg-red-50 text-red-500 border-red-200")}>
                      {account.isActive ? 'نشط' : 'معطل'}
                    </Badge>
                  </div>
                  <CardTitle className="text-xl font-black text-slate-800">{account.name}</CardTitle>
                  <CardDescription className="text-xs font-bold text-slate-400 capitalize">{account.type.replace('_', ' ')}</CardDescription>
                </CardHeader>

                <CardContent className="p-6 pt-0">
                  <div className="mt-4 flex flex-col gap-1">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">الرصيد الحالي</p>
                    <div className="text-3xl font-black text-slate-900 tabular-nums">
                      {formatCurrency(account.balance)}
                    </div>
                  </div>

                  <div className="mt-6 pt-6 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-muted-foreground group-hover:text-accent transition-colors">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4" />
                      <span>سجل المعاملات</span>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-accent group-hover:text-white transition-all">
                      <ArrowUpRight className="w-4 h-4" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="mt-12 p-8 rounded-[2rem] bg-accent/5 border border-accent/10 border-dashed flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4 text-right">
          <div className="p-4 rounded-2xl bg-white shadow-sm">
            <Calendar className="w-6 h-6 text-accent" />
          </div>
          <div>
            <h3 className="font-black text-slate-800">تحليل ربع سنوي</h3>
            <p className="text-sm text-slate-500 font-medium">إيرادات ومصروفات وصافي تدفق ومقارنة بين الأرباع لكل حساب</p>
          </div>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={exporting} className="rounded-2xl h-14 px-8 border-accent text-accent hover:bg-accent hover:text-white gap-3 font-black text-lg shadow-xl shadow-accent/5">
          {exporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
          {exporting ? 'جاري إعداد التحليل...' : 'تصدير التحليل الربع سنوي'}
        </Button>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingId ? 'تعديل الحساب' : 'إضافة حساب جديد'}</DialogTitle>
            <DialogDescription>
              أدخل بيانات الحساب أدناه
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>اسم الحساب</Label>
              <Input
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="مثال: الخزينة الرئيسية"
              />
            </div>
            <div className="space-y-2">
              <Label>نوع الحساب</Label>
              <Select
                value={formData.type}
                onValueChange={(val: any) => setFormData({ ...formData, type: val })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">نقدي (Cash)</SelectItem>
                  <SelectItem value="instapay">إنستاباي (InstaPay)</SelectItem>
                  <SelectItem value="vodafone_cash">فودافون كاش</SelectItem>
                  <SelectItem value="bank">حساب بنكي</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{editingId ? 'الرصيد الحالي' : 'الرصيد الافتتاحي'}</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={formData.balance}
                  onChange={(e) => setFormData({ ...formData, balance: Number(e.target.value) })}
                  className="flex-1"
                />
                <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
              </div>
              {editingId && (
                <p className="text-xs text-muted-foreground">
                  أي فرق في الرصيد سيتسجل تلقائياً كحركة تسوية، ولا يمكن أن يكون الرصيد سالباً.
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 pt-2">
              <Label>حالة الحساب</Label>
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="w-5 h-5 accent-accent"
              />
            </div>

            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)}>إلغاء</Button>
              <Button type="submit" disabled={formLoading} className="bg-accent text-slate-900 font-bold">
                {formLoading ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transactions Dialog */}
      <Dialog open={!!selectedAccount && !isFormOpen} onOpenChange={(open) => !open && setSelectedAccount(null)}>
        <DialogContent className="sm:max-w-[900px] h-[90vh] flex flex-col border-0 rounded-[3rem] p-0 overflow-hidden shadow-2xl">
          {selectedAccount && (
            <>
              <DialogHeader className={cn("p-8 text-white relative", getAccountColor(selectedAccount.type).split(' ').slice(0, 2).join(' '))}>
                <div className="absolute top-0 left-0 w-full h-full bg-black/10" />
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-4 rounded-3xl bg-white/20 backdrop-blur-md shadow-lg border border-white/20">
                      {getAccountIcon(selectedAccount.type)}
                    </div>
                    <div>
                      <DialogTitle className="text-3xl font-black mb-1">{selectedAccount.name}</DialogTitle>
                      <DialogDescription className="text-white/80 font-bold text-base">
                        كشف حساب تفصيلي وتحليل الحركات
                      </DialogDescription>
                    </div>
                  </div>
                  <div className="text-left bg-white/10 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10">
                    <p className="text-[10px] font-bold text-white/60 uppercase mb-1">الرصيد المتوفر</p>
                    <p className="text-2xl font-black">{formatCurrency(selectedAccount.balance)}</p>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex-1 min-h-0 flex flex-col bg-slate-50">
                {/* Filters & Tools bar */}
                <div className="p-6 bg-white border-b flex flex-wrap items-center justify-between gap-4 shadow-sm">
                  <div className="flex flex-wrap gap-4 items-center">
                    <div className="relative w-64 group">
                      <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-accent transition-colors" />
                      <Input
                        placeholder="بحث في المعاملات..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pr-10 h-11 rounded-xl border-slate-200 bg-slate-50 focus:bg-white transition-all shadow-inner"
                      />
                    </div>

                    <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                      <Tabs value={activeTab} onValueChange={(v: any) => setActiveTab(v)}>
                        <TabsList className="bg-transparent h-9 border-0 p-0">
                          <TabsTrigger value="all" className="rounded-lg text-[11px] font-black px-4 data-[state=active]:bg-white data-[state=active]:shadow-sm">الكل</TabsTrigger>
                          <TabsTrigger value="income" className="rounded-lg text-[11px] font-black px-4 data-[state=active]:bg-emerald-500 data-[state=active]:text-white">إيداعات</TabsTrigger>
                          <TabsTrigger value="expense" className="rounded-lg text-[11px] font-black px-4 data-[state=active]:bg-rose-500 data-[state=active]:text-white">سحوبات</TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border">
                      <Calendar className="w-4 h-4 text-muted-foreground" />
                      <div className="flex items-center gap-1">
                        <Input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="h-8 border-0 bg-transparent p-0 text-xs font-bold focus-visible:ring-0 w-[110px]"
                        />
                        <span className="text-slate-300 text-xs">←</span>
                        <Input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="h-8 border-0 bg-transparent p-0 text-xs font-bold focus-visible:ring-0 w-[110px]"
                        />
                      </div>
                      {(startDate || endDate) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => { setStartDate(''); setEndDate(''); }}
                          className="h-6 w-6 p-0 rounded-full hover:bg-slate-200"
                        >
                          ×
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Table Section */}
                <div className="flex-1 min-h-0 overflow-y-scroll p-6">
                  <div className="bg-white rounded-3xl border shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
                    <ScrollArea className="flex-1 min-h-0">
                      {transactionsLoading ? (
                        <div className="p-20 text-center space-y-4">
                          <div className="w-12 h-12 border-4 border-slate-200 border-t-accent rounded-full animate-spin mx-auto" />
                          <p className="text-muted-foreground font-bold animate-pulse">جاري جلب البيانات...</p>
                        </div>
                      ) : filteredTransactions.length > 0 ? (
                        <Table dir="rtl" wrapperClassName="overflow-visible">
                          <TableHeader className="bg-slate-50 sticky top-0 z-10">
                            <TableRow className="border-b-2">
                              <TableHead className="text-right py-4 font-black text-slate-700">التاريخ والوقت</TableHead>
                              <TableHead className="text-right py-4 font-black text-slate-700">بيان المعاملة</TableHead>
                              <TableHead className="text-center py-4 font-black text-slate-700">التصنيف</TableHead>
                              <TableHead className="text-left py-4 font-black text-slate-700">المبلغ</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody className="divide-y divide-slate-100">
                            {filteredTransactions.map((tx) => (
                              <TableRow key={tx.id} className="hover:bg-slate-50/50 transition-colors group">
                                <TableCell className="font-bold py-5 text-slate-600">
                                  <div className="flex flex-col">
                                    <span>{format(new Date(tx.createdAt), 'dd MMMM yyyy', { locale: arSA })}</span>
                                    <span className="text-[10px] text-slate-400 font-medium tabular-nums">{format(new Date(tx.createdAt), 'HH:mm:ss')}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="py-5">
                                  <div className="flex items-center gap-3">
                                    <div className={cn("w-2 h-2 rounded-full", tx.type === 'income' ? 'bg-emerald-500' : tx.description?.startsWith('استرجاع') ? 'bg-amber-500' : 'bg-rose-500')} />
                                    <span className="font-black text-slate-800">{tx.description}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-center py-5">
                                  {tx.description?.startsWith('استرجاع') ? (
                                    <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-0 rounded-lg px-3 py-1 font-black gap-1">
                                      <RotateCcw className="w-3 h-3" />
                                      مُسترجع
                                    </Badge>
                                  ) : tx.description?.startsWith('سحب') ? (
                                    <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-0 rounded-lg px-3 py-1 font-black gap-1">
                                      <MinusCircle className="w-3 h-3" />
                                      سحب
                                    </Badge>
                                  ) : tx.type === 'income' ? (
                                    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0 rounded-lg px-3 py-1 font-black gap-1">
                                      <ArrowDownLeft className="w-3 h-3" />
                                      تحصيل
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-rose-100 text-rose-700 hover:bg-rose-100 border-0 rounded-lg px-3 py-1 font-black gap-1">
                                      <ArrowUpRight className="w-3 h-3" />
                                      صرف
                                    </Badge>
                                  )}
                                </TableCell>
                                <TableCell className="text-left py-5 font-black ltr tabular-nums">
                                  <span className={cn("text-xl tracking-tight flex items-center justify-end gap-1 group-hover:scale-105 transition-transform",
                                    tx.description?.startsWith('استرجاع') ? "text-amber-600" :
                                    tx.description?.startsWith('سحب') ? "text-rose-600" :
                                    tx.type === 'income' ? "text-emerald-600" : "text-rose-600"
                                  )}>
                                    {tx.description?.startsWith('استرجاع') ? '↩' : tx.type === 'income' ? '+' : '-'}
                                    {formatCurrency(tx.amount)}
                                  </span>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground animate-in zoom-in-95 duration-500">
                          <div className="w-24 h-24 rounded-full bg-slate-50 flex items-center justify-center mb-6">
                            <History className="w-12 h-12 opacity-10" />
                          </div>
                          <p className="text-xl font-black text-slate-300">لا توجد معاملات لهذه الفترة</p>
                          <p className="text-sm font-medium mt-2">جرّب تغيير فلاتر البحث أو التاريخ</p>
                        </div>
                      )}
                    </ScrollArea>
                    <div className="p-4 bg-slate-50 border-t flex items-center justify-between text-[11px] font-bold text-slate-400">
                      <span>إجمالي المعاملات المعروضة: {filteredTransactions.length}</span>
                      <span className="tabular-nums">تحديث تلقائي كل 10 ثواني</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AccountsPage;
