import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useExpenses } from '@/contexts/ExpensesContext';
import { ExpenseCategory } from '@/types';
import {
  Wallet,
  Plus,
  X,
  CalendarDays,
  FileSpreadsheet,
  TrendingDown,
  DollarSign,
  Pencil,
  Trash2,
  AlertTriangle,
  Save,
  Banknote,
  Smartphone,
  CreditCard,
  Landmark,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAccounts } from '@/contexts/AccountsContext';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ar, formatCurrency } from '@/lib/translations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

/* -------------------------------------------------------------------------- */
/*                              Category Config                                */
/* -------------------------------------------------------------------------- */

const categoryIcons: Record<ExpenseCategory, string> = {
  rent: '🏠',
  tools: '🔧',
  electricity: '⚡',
  supplies: '📦',
  salary: '💰',
  marketing: '📢',
  maintenance: '🔩',
  other: '📝',
};

const categoryLabels: Record<ExpenseCategory, string> = {
  rent: ar.rent,
  tools: ar.tools,
  electricity: ar.electricity,
  supplies: ar.supplies,
  salary: ar.salary,
  marketing: ar.marketing,
  maintenance: ar.maintenance,
  other: ar.other,
};

/* -------------------------------------------------------------------------- */
/*                         Account Selector Card                               */
/* -------------------------------------------------------------------------- */

const getAccountIcon = (type: string) => {
  switch (type) {
    case 'cash': return Banknote;
    case 'instapay': return Smartphone;
    case 'vodafone_cash': return CreditCard;
    case 'bank': return Landmark;
    default: return HelpCircle;
  }
};

const getAccountStyle = (type: string) => {
  switch (type) {
    case 'cash':
      return { gradient: 'from-green-500 to-green-600', bg: 'bg-green-50', border: 'border-green-300', text: 'text-green-700', ring: 'ring-green-300' };
    case 'instapay':
      return { gradient: 'from-blue-500 to-blue-600', bg: 'bg-blue-50', border: 'border-blue-300', text: 'text-blue-700', ring: 'ring-blue-300' };
    case 'vodafone_cash':
      return { gradient: 'from-red-500 to-red-600', bg: 'bg-red-50', border: 'border-red-300', text: 'text-red-700', ring: 'ring-red-300' };
    case 'bank':
      return { gradient: 'from-orange-500 to-orange-600', bg: 'bg-orange-50', border: 'border-orange-300', text: 'text-orange-700', ring: 'ring-orange-300' };
    default:
      return { gradient: 'from-gray-500 to-gray-600', bg: 'bg-gray-50', border: 'border-gray-300', text: 'text-gray-700', ring: 'ring-gray-300' };
  }
};

interface AccountSelectorProps {
  selectedId: string;
  onSelect: (id: string) => void;
  accounts: any[];
}

const AccountSelectorCards: React.FC<AccountSelectorProps> = ({ selectedId, onSelect, accounts }) => {
  if (accounts.length === 0) {
    return (
      <div className="p-4 rounded-xl border-2 border-dashed text-center text-muted-foreground text-sm">
        لا توجد حسابات نشطة. أضف حساباً من صفحة الحسابات.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {accounts.map((account) => {
        const Icon = getAccountIcon(account.type);
        const style = getAccountStyle(account.type);
        const isSelected = selectedId === account.id;

        return (
          <button
            key={account.id}
            type="button"
            onClick={() => onSelect(account.id)}
            className={cn(
              'relative flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all duration-200 text-center hover:scale-105',
              isSelected
                ? `${style.border} shadow-lg ring-2 ${style.ring} ring-offset-1`
                : 'border-border hover:border-muted-foreground/30'
            )}
          >
            <div
              className={cn(
                'w-12 h-12 rounded-xl flex items-center justify-center transition-all',
                isSelected
                  ? `bg-gradient-to-br ${style.gradient} text-white shadow-md`
                  : `${style.bg}`
              )}
            >
              <Icon className={cn('w-6 h-6', !isSelected && style.text)} />
            </div>
            <div>
              <p className={cn('font-bold text-xs', isSelected ? 'text-foreground' : 'text-muted-foreground')}>
                {account.name}
              </p>
              <p className="text-[11px] font-mono text-muted-foreground/70 mt-0.5">
                {formatCurrency(account.balance)}
              </p>
            </div>
            {isSelected && (
              <div className={cn('absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-gradient-to-br', style.gradient)} />
            )}
          </button>
        );
      })}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                              Quick Account Badge                            */
/* -------------------------------------------------------------------------- */

interface QuickAccountPickerProps {
  selectedId: string;
  onSelect: (id: string) => void;
  accounts: any[];
}

const QuickAccountPicker: React.FC<QuickAccountPickerProps> = ({ selectedId, onSelect, accounts }) => {
  const [open, setOpen] = useState(false);
  const selected = accounts.find(a => a.id === selectedId);

  if (accounts.length === 0) return null;

  const style = selected ? getAccountStyle(selected.type) : getAccountStyle('cash');
  const Icon = selected ? getAccountIcon(selected.type) : Wallet;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          'h-12 px-3 rounded-xl border-2 flex items-center gap-2 font-bold text-sm transition-all',
          selected ? `${style.border} ${style.bg} ${style.text}` : 'border-border text-muted-foreground'
        )}
      >
        <Icon className="w-4 h-4 flex-shrink-0" />
        <span className="max-w-[80px] truncate">{selected?.name || 'حساب'}</span>
        <ChevronDown className={cn('w-3 h-3 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute top-full right-0 mt-1 z-50 bg-popover border rounded-xl shadow-xl p-2 min-w-[200px]">
          {accounts.map(acc => {
            const AccIcon = getAccountIcon(acc.type);
            const s = getAccountStyle(acc.type);
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => { onSelect(acc.id); setOpen(false); }}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  selectedId === acc.id ? `${s.bg} ${s.text}` : 'hover:bg-muted'
                )}
              >
                <AccIcon className={cn('w-4 h-4', s.text)} />
                <div className="flex-1 text-right">
                  <p className="font-bold">{acc.name}</p>
                  <p className="text-xs text-muted-foreground">{formatCurrency(acc.balance)}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};


/* -------------------------------------------------------------------------- */
/*                              Main Component                                 */
/* -------------------------------------------------------------------------- */

const ExpensesPage = () => {
  const { expenses, addExpense, updateExpense, deleteExpense, getTodayExpenses, getMonthExpenses, getTotalExpenses, categories } = useExpenses();
  const { user } = useAuth();
  const { accounts } = useAccounts();

  const activeAccounts = accounts.filter(a => a.isActive);
  const defaultAccountId = activeAccounts.find(a => a.type === 'cash')?.id || activeAccounts[0]?.id || '';

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<{
    id: string;
    title: string;
    category: ExpenseCategory;
    amount: string;
    notes: string;
    date: Date | string;
    accountId: string;
  } | null>(null);

  const [filter, setFilter] = useState<'today' | 'month'>('today');

  /* ----- New Expense (Modal) ----- */
  const [newExpense, setNewExpense] = useState({
    title: '',
    category: 'other' as ExpenseCategory,
    amount: '',
    notes: '',
    accountId: defaultAccountId,
    date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
  });

  /* ----- Quick Add ----- */
  const [quickTitle, setQuickTitle] = useState('');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickCategory, setQuickCategory] = useState<ExpenseCategory>('other');
  const [quickAccountId, setQuickAccountId] = useState<string>(defaultAccountId);

  const filteredExpenses = filter === 'today' ? getTodayExpenses() : getMonthExpenses();
  const total = getTotalExpenses(filteredExpenses);

  /* ------------------------------------------------------------------ */
  /*  Handlers                                                            */
  /* ------------------------------------------------------------------ */

  const handleQuickAdd = async () => {
    if (!quickTitle || !quickAmount) {
      toast.error(ar.fillRequiredFields);
      return;
    }
    const accountId = quickAccountId || defaultAccountId;
    if (!accountId) {
      toast.error('يجب اختيار حساب أولاً');
      return;
    }

    try {
      await addExpense({
        title: quickTitle,
        category: quickCategory,
        amount: parseFloat(quickAmount),
        date: new Date(),
        accountId,
      });

      setQuickTitle('');
      setQuickAmount('');
      setQuickCategory('other');
      toast.success(ar.expenseAdded);
    } catch {
      return; // the expenses context already showed the reason
    }
  };

  const handleAddExpense = async () => {
    if (!newExpense.title || !newExpense.amount) {
      toast.error(ar.fillRequiredFields);
      return;
    }
    const accountId = newExpense.accountId || defaultAccountId;
    if (!accountId) {
      toast.error('يجب اختيار حساب الدفع');
      return;
    }

    try {
      await addExpense({
        title: newExpense.title,
        category: newExpense.category,
        amount: parseFloat(newExpense.amount),
        date: new Date(newExpense.date),
        notes: newExpense.notes || undefined,
        accountId,
      });

      setNewExpense({ title: '', category: 'other', amount: '', notes: '', accountId: defaultAccountId, date: format(new Date(), "yyyy-MM-dd'T'HH:mm") });
      setShowAddModal(false);
      toast.success(ar.expenseAdded);
    } catch {
      return; // the expenses context already showed the reason
    }
  };

  const handleEditClick = (expense: any) => {
    setEditingExpense({
      id: expense.id,
      title: expense.title,
      category: expense.category,
      amount: expense.amount.toString(),
      notes: expense.notes || '',
      date: expense.date ? format(new Date(expense.date), "yyyy-MM-dd'T'HH:mm") : format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      accountId: expense.accountId || defaultAccountId,
    });
    setShowEditModal(true);
  };

  const handleUpdateExpense = async () => {
    if (!editingExpense || !editingExpense.title || !editingExpense.amount) {
      toast.error(ar.fillRequiredFields);
      return;
    }

    try {
      await updateExpense(editingExpense.id, {
        title: editingExpense.title,
        category: editingExpense.category,
        amount: parseFloat(editingExpense.amount),
        date: new Date(editingExpense.date),
        notes: editingExpense.notes || undefined,
        accountId: editingExpense.accountId || undefined,
      });

      setShowEditModal(false);
      setEditingExpense(null);
    } catch {
      return; // the expenses context already showed the reason
    }
  };

  const handleDeleteClick = (id: string) => {
    setExpenseToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (expenseToDelete) {
      await deleteExpense(expenseToDelete);
      setExpenseToDelete(null);
      setDeleteConfirmOpen(false);
    }
  };

  /* Helper: find account name for a given id */
  const getAccountName = (id?: string) => {
    if (!id) return null;
    return accounts.find(a => a.id === id)?.name || null;
  };

  /* ------------------------------------------------------------------ */
  /*  Render                                                              */
  /* ------------------------------------------------------------------ */

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center shadow-lg shadow-rose-500/20">
            <Wallet className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-foreground">{ar.expenses}</h1>
            <p className="text-muted-foreground text-sm">{ar.trackExpenses}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/daily">
            <Button variant="outline" className="gap-2 rounded-xl h-11">
              <CalendarDays className="w-4 h-4" />
              {ar.dailyView}
            </Button>
          </Link>
          <Link to="/expenses/export">
            <Button variant="outline" className="gap-2 rounded-xl h-11 border-accent text-accent hover:bg-accent/10">
              <FileSpreadsheet className="w-4 h-4" />
              {ar.export}
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Add Expense Card */}
      <Card className="border-2 border-dashed border-rose-200 bg-gradient-to-l from-rose-50/50 to-transparent shadow-lg">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Plus className="w-5 h-5 text-rose-500" />
            إضافة مصروف سريع
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3 items-end flex-wrap">
            {/* Title */}
            <div className="flex-1 min-w-[160px]">
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">العنوان *</label>
              <Input
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="وصف المصروف..."
                className="h-12 rounded-xl bg-background"
              />
            </div>

            {/* Amount */}
            <div className="w-40">
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">المبلغ *</label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder="0.00"
                  className="h-12 rounded-xl bg-background text-lg font-bold flex-1"
                  dir="ltr"
                />
                <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
              </div>
            </div>

            {/* Category */}
            <div className="w-32">
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">الفئة</label>
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value as ExpenseCategory)}
                className="h-12 w-full rounded-xl border border-input bg-background px-3 text-sm"
              >
                {categories.map(cat => (
                  <option key={cat} value={cat}>
                    {categoryIcons[cat]} {categoryLabels[cat]}
                  </option>
                ))}
              </select>
            </div>

            {/* Account Picker */}
            <div>
              <label className="text-xs font-bold text-muted-foreground mb-1.5 block">طريقة الدفع</label>
              <QuickAccountPicker
                selectedId={quickAccountId || defaultAccountId}
                onSelect={setQuickAccountId}
                accounts={activeAccounts}
              />
            </div>

            {/* Add Button */}
            <Button
              onClick={handleQuickAdd}
              className="h-12 px-6 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold shadow-lg shadow-rose-500/20"
            >
              <Plus className="w-5 h-5 ml-2" />
              إضافة
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setNewExpense(prev => ({ ...prev, accountId: quickAccountId || defaultAccountId }));
                setShowAddModal(true);
              }}
              className="h-12 rounded-xl"
            >
              المزيد...
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="bg-card/50 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">مصروفات اليوم</p>
                <p className="text-2xl font-black text-rose-500 mt-1">{formatCurrency(getTotalExpenses(getTodayExpenses()))}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center">
                <TrendingDown className="w-6 h-6 text-rose-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">مصروفات الشهر</p>
                <p className="text-2xl font-black text-amber-500 mt-1">{formatCurrency(getTotalExpenses(getMonthExpenses()))}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-amber-500" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">عدد المصروفات</p>
                <p className="text-2xl font-black text-foreground mt-1">{filteredExpenses.length}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                <Wallet className="w-6 h-6 text-muted-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter & List */}
      <Card className="border-0 shadow-lg">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">قائمة المصروفات</CardTitle>
            <div className="flex items-center gap-1 bg-muted rounded-xl p-1">
              <Button
                variant={filter === 'today' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setFilter('today')}
                className="rounded-lg text-xs h-8"
              >
                {ar.today}
              </Button>
              <Button
                variant={filter === 'month' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setFilter('month')}
                className="rounded-lg text-xs h-8"
              >
                {ar.thisMonth}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {filteredExpenses.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
                <Wallet className="w-8 h-8 text-muted-foreground/50" />
              </div>
              <p className="text-muted-foreground font-medium">{ar.noExpenses} {filter === 'today' ? ar.today : ar.thisMonth}</p>
              <p className="text-xs text-muted-foreground/70 mt-1">استخدم الإضافة السريعة بالأعلى لإضافة مصروف جديد</p>
            </div>
          ) : (
            filteredExpenses.map((expense, index) => {
              const accName = getAccountName(expense.accountId);
              return (
                <div
                  key={expense.id}
                  className="group flex items-center justify-between p-4 rounded-xl bg-muted/30 hover:bg-muted/50 transition-all animate-fade-in"
                  style={{ animationDelay: `${index * 30}ms` }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-background flex items-center justify-center text-2xl shadow-sm">
                      {categoryIcons[expense.category]}
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground">{expense.title}</h3>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 flex-wrap">
                        <Badge variant="secondary" className="text-[10px] font-medium">
                          {categoryLabels[expense.category]}
                        </Badge>
                        <span>•</span>
                        <span>{format(new Date(expense.date), 'yyyy/MM/dd - hh:mm a')}</span>
                        {accName && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1 font-bold">
                              <Wallet className="w-3 h-3" />
                              {accName}
                            </span>
                          </>
                        )}
                      </div>
                      {expense.notes && (
                        <p className="text-xs text-muted-foreground/70 mt-1">{expense.notes}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {user?.role === 'admin' && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-blue-500 hover:bg-blue-50"
                          onClick={() => handleEditClick(expense)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-50"
                          onClick={() => handleDeleteClick(expense.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                    <span className="text-xl font-black text-rose-500">
                      -{formatCurrency(expense.amount)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* ================================================================ */}
      {/*  Add Expense Modal                                                */}
      {/* ================================================================ */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="sm:max-w-[520px] rounded-[2rem] border-0 shadow-2xl p-0 overflow-hidden">
          <div className="bg-gradient-to-l from-rose-500 to-rose-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-2xl font-black text-white">{ar.addExpense}</DialogTitle>
              <DialogDescription className="text-white/80">
                أضف مصروف جديد مع تفاصيل كاملة
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
            {/* Title */}
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-2 block">
                {ar.title} *
              </label>
              <Input
                value={newExpense.title}
                onChange={(e) => setNewExpense(prev => ({ ...prev, title: e.target.value }))}
                className="h-12 rounded-xl"
                placeholder={ar.expenseTitle}
              />
            </div>

            {/* Date & Time */}
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-2 block">
                التاريخ والوقت *
              </label>
              <Input
                type="datetime-local"
                value={newExpense.date}
                onChange={(e) => setNewExpense(prev => ({ ...prev, date: e.target.value }))}
                className="h-12 rounded-xl text-right"
              />
            </div>

            {/* Category */}
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-2 block">
                {ar.category}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {categories.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewExpense(prev => ({ ...prev, category: cat }))}
                    className={cn(
                      'p-2.5 rounded-xl border-2 transition-all flex flex-col items-center gap-1',
                      newExpense.category === cat
                        ? 'border-rose-500 bg-rose-50 shadow-lg shadow-rose-500/10'
                        : 'border-border hover:border-rose-300 hover:bg-rose-50/50'
                    )}
                  >
                    <span className="text-xl">{categoryIcons[cat]}</span>
                    <span className="text-[10px] font-bold leading-tight">{categoryLabels[cat]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Amount */}
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-2 block">
                {ar.amount} *
              </label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense(prev => ({ ...prev, amount: e.target.value }))}
                  className="h-14 rounded-xl text-2xl font-black text-center flex-1"
                  placeholder="0.00"
                  dir="ltr"
                />
                <span className="text-lg font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
              </div>
            </div>

            {/* Payment Method - Account Selector Cards */}
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-3 block flex items-center gap-2">
                <Wallet className="w-4 h-4 text-rose-500" />
                طريقة الدفع (الحساب المسحوب منه) *
              </label>
              <AccountSelectorCards
                selectedId={newExpense.accountId || defaultAccountId}
                onSelect={(id) => setNewExpense(prev => ({ ...prev, accountId: id }))}
                accounts={activeAccounts}
              />
              {/* Selected account balance indicator */}
              {(newExpense.accountId || defaultAccountId) && activeAccounts.length > 0 && (() => {
                const acc = activeAccounts.find(a => a.id === (newExpense.accountId || defaultAccountId));
                const style = acc ? getAccountStyle(acc.type) : null;
                return acc ? (
                  <div className={cn('mt-2 flex items-center gap-2 text-xs font-bold rounded-lg px-3 py-2', style?.bg, style?.text)}>
                    <Wallet className="w-3 h-3" />
                    <span>الرصيد الحالي: {formatCurrency(acc.balance)}</span>
                    {newExpense.amount && parseFloat(newExpense.amount) > 0 && (
                      <>
                        <span>→</span>
                        <span>بعد الخصم: {formatCurrency(acc.balance - parseFloat(newExpense.amount))}</span>
                      </>
                    )}
                  </div>
                ) : null;
              })()}
            </div>

            {/* Notes */}
            <div>
              <label className="text-sm font-bold text-muted-foreground mb-2 block">
                {ar.notes}
              </label>
              <textarea
                value={newExpense.notes}
                onChange={(e) => setNewExpense(prev => ({ ...prev, notes: e.target.value }))}
                className="w-full h-20 rounded-xl border border-input bg-background px-4 py-3 text-sm resize-none focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                placeholder={ar.optionalNotes}
              />
            </div>
          </div>

          <DialogFooter className="p-6 pt-0 gap-3">
            <Button
              onClick={handleAddExpense}
              className="flex-1 h-14 rounded-2xl bg-rose-500 hover:bg-rose-600 text-lg font-black shadow-lg shadow-rose-500/20"
            >
              <Plus className="w-5 h-5 ml-2" />
              {ar.addExpense}
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowAddModal(false)}
              className="h-14 px-6 rounded-2xl"
            >
              {ar.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ================================================================ */}
      {/*  Edit Expense Modal                                               */}
      {/* ================================================================ */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="sm:max-w-[520px] rounded-[2rem] border-0 shadow-2xl p-0 overflow-hidden">
          <div className="bg-gradient-to-l from-blue-500 to-blue-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-2xl font-black text-white">تعديل المصروف</DialogTitle>
              <DialogDescription className="text-white/80">
                تعديل بيانات المصروف المسجل
              </DialogDescription>
            </DialogHeader>
          </div>

          {editingExpense && (
            <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
              {/* Title */}
              <div>
                <label className="text-sm font-bold text-muted-foreground mb-2 block">
                  {ar.title} *
                </label>
                <Input
                  value={editingExpense.title}
                  onChange={(e) => setEditingExpense(prev => prev ? ({ ...prev, title: e.target.value }) : null)}
                  className="h-12 rounded-xl"
                  placeholder={ar.expenseTitle}
                />
              </div>

              {/* Date & Time */}
              <div>
                <label className="text-sm font-bold text-muted-foreground mb-2 block">
                  التاريخ والوقت *
                </label>
                <Input
                  type="datetime-local"
                  value={editingExpense.date as string}
                  onChange={(e) => setEditingExpense(prev => prev ? ({ ...prev, date: e.target.value }) : null)}
                  className="h-12 rounded-xl text-right"
                />
              </div>

              {/* Category */}
              <div>
                <label className="text-sm font-bold text-muted-foreground mb-2 block">
                  {ar.category}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {categories.map(cat => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setEditingExpense(prev => prev ? ({ ...prev, category: cat }) : null)}
                      className={cn(
                        'p-2.5 rounded-xl border-2 transition-all flex flex-col items-center gap-1',
                        editingExpense.category === cat
                          ? 'border-blue-500 bg-blue-50 shadow-lg shadow-blue-500/10'
                          : 'border-border hover:border-blue-300 hover:bg-blue-50/50'
                      )}
                    >
                      <span className="text-xl">{categoryIcons[cat]}</span>
                      <span className="text-[10px] font-bold leading-tight">{categoryLabels[cat]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount */}
              <div>
                <label className="text-sm font-bold text-muted-foreground mb-2 block">
                  {ar.amount} *
                </label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={editingExpense.amount}
                    onChange={(e) => setEditingExpense(prev => prev ? ({ ...prev, amount: e.target.value }) : null)}
                    className="h-14 rounded-xl text-2xl font-black text-center flex-1"
                    placeholder="0.00"
                    dir="ltr"
                  />
                  <span className="text-lg font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <label className="text-sm font-bold text-muted-foreground mb-3 block flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-blue-500" />
                  طريقة الدفع (الحساب المسحوب منه)
                </label>
                <AccountSelectorCards
                  selectedId={editingExpense.accountId || defaultAccountId}
                  onSelect={(id) => setEditingExpense(prev => prev ? ({ ...prev, accountId: id }) : null)}
                  accounts={activeAccounts}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-sm font-bold text-muted-foreground mb-2 block">
                  {ar.notes}
                </label>
                <textarea
                  value={editingExpense.notes}
                  onChange={(e) => setEditingExpense(prev => prev ? ({ ...prev, notes: e.target.value }) : null)}
                  className="w-full h-20 rounded-xl border border-input bg-background px-4 py-3 text-sm resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder={ar.optionalNotes}
                />
              </div>
            </div>
          )}

          <DialogFooter className="p-6 pt-0 gap-3">
            <Button
              onClick={handleUpdateExpense}
              className="flex-1 h-14 rounded-2xl bg-blue-500 hover:bg-blue-600 text-lg font-black shadow-lg shadow-blue-500/20"
            >
              <Save className="w-5 h-5 ml-2" />
              حفظ التعديلات
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowEditModal(false)}
              className="h-14 px-6 rounded-2xl"
            >
              {ar.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-2xl">
          <DialogHeader>
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-red-600" />
            </div>
            <DialogTitle className="text-xl">تأكيد الحذف</DialogTitle>
            <DialogDescription>
              هل أنت متأكد من حذف هذا المصروف؟ سيتم استرجاع المبلغ للحساب تلقائياً. لا يمكن التراجع عن هذا الإجراء.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
              className="flex-1 rounded-xl"
            >
              إلغاء
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              className="flex-1 rounded-xl bg-red-600 hover:bg-red-700"
            >
              حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExpensesPage;
