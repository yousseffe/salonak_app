import React, { useState, useMemo } from 'react';
import { useExpenses } from '@/contexts/ExpensesContext';
import { Calendar, Download, FileSpreadsheet, Filter, ArrowRight } from 'lucide-react';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { ar as arLocale } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ar, formatCurrency } from '@/lib/translations';
import { ExpenseCategory } from '@/types';

type PeriodFilter = 'custom' | 'today' | 'week' | 'month';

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

const ExpenseExportPage = () => {
  const { expenses, categories, getTotalExpenses } = useExpenses();
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('month');
  const [startDate, setStartDate] = useState<Date>(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date>(endOfMonth(new Date()));

  const handlePeriodChange = (period: PeriodFilter) => {
    setPeriodFilter(period);
    const now = new Date();
    
    switch (period) {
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

  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      const expDate = new Date(exp.date);
      return isWithinInterval(expDate, { start: startOfDay(startDate), end: endOfDay(endDate) });
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [expenses, startDate, endDate]);

  const totalAmount = getTotalExpenses(filteredExpenses);

  const categoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    filteredExpenses.forEach(exp => {
      totals[exp.category] = (totals[exp.category] || 0) + exp.amount;
    });
    return totals;
  }, [filteredExpenses]);

  const exportToXLSX = () => {
    const exportData = filteredExpenses.map(exp => ({
      'التاريخ': format(new Date(exp.date), 'yyyy-MM-dd'),
      'العنوان': exp.title,
      'الفئة': categoryLabels[exp.category],
      'المبلغ (جنيه)': exp.amount.toFixed(2),
      'ملاحظات': exp.notes || '-'
    }));

    const summaryData = [
      {},
      { 'التاريخ': 'ملخص', 'العنوان': '', 'الفئة': '', 'المبلغ (جنيه)': '', 'ملاحظات': '' },
      { 'التاريخ': 'الفترة', 'العنوان': `${format(startDate, 'yyyy/MM/dd')} - ${format(endDate, 'yyyy/MM/dd')}`, 'الفئة': '', 'المبلغ (جنيه)': '', 'ملاحظات': '' },
      { 'التاريخ': 'إجمالي المصروفات', 'العنوان': '', 'الفئة': '', 'المبلغ (جنيه)': totalAmount.toFixed(2), 'ملاحظات': '' },
      { 'التاريخ': 'عدد السجلات', 'العنوان': filteredExpenses.length.toString(), 'الفئة': '', 'المبلغ (جنيه)': '', 'ملاحظات': '' },
      {},
      { 'التاريخ': 'حسب الفئة', 'العنوان': '', 'الفئة': '', 'المبلغ (جنيه)': '', 'ملاحظات': '' },
      ...Object.entries(categoryTotals).map(([cat, amount]) => ({
        'التاريخ': categoryLabels[cat as ExpenseCategory],
        'العنوان': '',
        'الفئة': '',
        'المبلغ (جنيه)': amount.toFixed(2),
        'ملاحظات': ''
      }))
    ];

    const allData = [...exportData, ...summaryData];

    const ws = XLSX.utils.json_to_sheet(allData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'المصروفات');

    ws['!cols'] = [
      { wch: 12 },
      { wch: 30 },
      { wch: 15 },
      { wch: 12 },
      { wch: 40 }
    ];

    const filename = `المصروفات_${format(startDate, 'yyyy-MM-dd')}_الى_${format(endDate, 'yyyy-MM-dd')}.xlsx`;
    
    XLSX.writeFile(wb, filename);
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      rent: 'bg-blue-500/10 text-blue-600 border-blue-500/30',
      tools: 'bg-orange-500/10 text-orange-600 border-orange-500/30',
      electricity: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/30',
      supplies: 'bg-purple-500/10 text-purple-600 border-purple-500/30',
      salary: 'bg-green-500/10 text-green-600 border-green-500/30',
      marketing: 'bg-pink-500/10 text-pink-600 border-pink-500/30',
      maintenance: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/30',
      other: 'bg-gray-500/10 text-gray-600 border-gray-500/30'
    };
    return colors[category] || colors.other;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b border-border sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center gap-4">
            <Link to="/expenses" className="p-2 hover:bg-muted rounded-lg transition-colors">
              <ArrowRight className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{ar.exportExpenses}</h1>
              <p className="text-muted-foreground text-sm">{ar.generateReports}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">
        {/* Filters Section */}
        <div className="bg-card rounded-2xl border border-border p-6">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="w-5 h-5 text-accent" />
            <h2 className="font-semibold text-lg">{ar.selectPeriod}</h2>
          </div>

          {/* Quick Period Buttons */}
          <div className="flex flex-wrap gap-2 mb-6">
            {(['today', 'week', 'month', 'custom'] as PeriodFilter[]).map(period => (
              <button
                key={period}
                onClick={() => handlePeriodChange(period)}
                className={`px-4 py-2 rounded-xl font-medium transition-all ${
                  periodFilter === period
                    ? 'bg-accent text-accent-foreground'
                    : 'bg-muted hover:bg-muted/80 text-foreground'
                }`}
              >
                {period === 'today' && ar.today}
                {period === 'week' && ar.thisWeek}
                {period === 'month' && ar.thisMonth}
                {period === 'custom' && ar.customRange}
              </button>
            ))}
          </div>

          {/* Date Pickers */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">{ar.startDate}</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal h-12 rounded-xl"
                    onClick={() => setPeriodFilter('custom')}
                  >
                    <Calendar className="ml-2 h-4 w-4" />
                    {format(startDate, 'yyyy/MM/dd')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => date && setStartDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-2">{ar.endDate}</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal h-12 rounded-xl"
                    onClick={() => setPeriodFilter('custom')}
                  >
                    <Calendar className="ml-2 h-4 w-4" />
                    {format(endDate, 'yyyy/MM/dd')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={endDate}
                    onSelect={(date) => date && setEndDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-card rounded-2xl border border-border p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5 text-destructive" />
              </div>
              <span className="text-muted-foreground font-medium">{ar.totalExpenses}</span>
            </div>
            <p className="text-3xl font-bold text-destructive">{formatCurrency(totalAmount)}</p>
          </div>

          <div className="bg-card rounded-2xl border border-border p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-accent" />
              </div>
              <span className="text-muted-foreground font-medium">{ar.period}</span>
            </div>
            <p className="text-lg font-semibold">
              {format(startDate, 'MM/dd')} - {format(endDate, 'yyyy/MM/dd')}
            </p>
          </div>

          <div className="bg-card rounded-2xl border border-border p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Filter className="w-5 h-5 text-primary" />
              </div>
              <span className="text-muted-foreground font-medium">{ar.records}</span>
            </div>
            <p className="text-3xl font-bold">{filteredExpenses.length}</p>
          </div>
        </div>

        {/* Category Breakdown */}
        {Object.keys(categoryTotals).length > 0 && (
          <div className="bg-card rounded-2xl border border-border p-6">
            <h3 className="font-semibold text-lg mb-4">{ar.byCategory}</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {Object.entries(categoryTotals).map(([category, amount]) => (
                <div 
                  key={category} 
                  className={`p-4 rounded-xl border ${getCategoryColor(category)}`}
                >
                  <p className="text-xs font-medium uppercase mb-1">{categoryLabels[category as ExpenseCategory]}</p>
                  <p className="text-lg font-bold">{formatCurrency(amount)}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Preview Table */}
        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="p-6 border-b border-border">
            <h3 className="font-semibold text-lg">{ar.preview} ({filteredExpenses.length} {ar.records})</h3>
          </div>
          
          {filteredExpenses.length === 0 ? (
            <div className="p-12 text-center">
              <FileSpreadsheet className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <p className="text-muted-foreground">{ar.noExpensesFound}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-right p-4 font-medium text-muted-foreground">{ar.date}</th>
                    <th className="text-right p-4 font-medium text-muted-foreground">{ar.title}</th>
                    <th className="text-right p-4 font-medium text-muted-foreground">{ar.category}</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">{ar.amount}</th>
                    <th className="text-right p-4 font-medium text-muted-foreground">{ar.notes}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.slice(0, 10).map((expense, index) => (
                    <tr key={expense.id} className={index % 2 === 0 ? 'bg-background' : 'bg-muted/20'}>
                      <td className="p-4 text-sm">{format(new Date(expense.date), 'yyyy/MM/dd')}</td>
                      <td className="p-4 font-medium">{expense.title}</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getCategoryColor(expense.category)}`}>
                          {categoryLabels[expense.category]}
                        </span>
                      </td>
                      <td className="p-4 text-left font-semibold text-destructive">{formatCurrency(expense.amount)}</td>
                      <td className="p-4 text-sm text-muted-foreground">{expense.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredExpenses.length > 10 && (
                <div className="p-4 text-center text-muted-foreground text-sm border-t border-border">
                  {ar.showingRecords} 10 {ar.of} {filteredExpenses.length}. {ar.exportToSeeAll}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Export Button */}
        <div className="flex justify-center pb-6">
          <button
            onClick={exportToXLSX}
            disabled={filteredExpenses.length === 0}
            className="flex items-center gap-3 px-8 py-4 bg-accent text-accent-foreground rounded-2xl font-bold text-lg hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
          >
            <Download className="w-6 h-6" />
            {ar.exportToExcel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExpenseExportPage;
