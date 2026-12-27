import React, { useState } from 'react';
import { useInvoice } from '@/contexts/InvoiceContext';
import { useExpenses } from '@/contexts/ExpensesContext';
import { ar, formatCurrency } from '@/lib/translations';
import { 
  BarChart3, 
  Calendar, 
  Download, 
  FileText, 
  Filter, 
  Search, 
  TrendingUp, 
  TrendingDown,
  PieChart as PieChartIcon,
  ChevronDown,
  ArrowRight,
  Printer,
  Receipt,
  Package,
  Clock
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { exportMultipleSheets } from '@/lib/excel';
import { startOfMonth, endOfMonth, format, startOfDay, endOfDay, parseISO } from 'date-fns';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#84cc16'];

const ReportsPage = () => {
  const { invoices } = useInvoice();
  const { expenses } = useExpenses();
  const [searchTerm, setSearchTerm] = useState('');
  
  // Date Range State
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));

  // Filter Data based on Date Range
  const filteredInvoices = React.useMemo(() => {
    // Robust date parsing using date-fns
    const start = startOfDay(parseISO(startDate));
    const end = endOfDay(parseISO(endDate));
    
    return invoices.filter(inv => {
      const date = new Date(inv.createdAt);
      return date >= start && date <= end;
    });
  }, [invoices, startDate, endDate]);

  const filteredExpenses = React.useMemo(() => {
    const start = startOfDay(parseISO(startDate));
    const end = endOfDay(parseISO(endDate));

    return expenses.filter(exp => {
      const date = new Date(exp.date);
      return date >= start && date <= end;
    });
  }, [expenses, startDate, endDate]);

  const totalRevenue = filteredInvoices.reduce((sum, inv) => sum + inv.total, 0);
  const totalExpenses = filteredExpenses.reduce((sum, exp) => sum + exp.amount, 0);

  // Calculate Sales by Category (Service vs Product)
  const salesByData = React.useMemo(() => {
    let servicesTotal = 0;
    let productsTotal = 0;

    filteredInvoices.forEach(inv => {
      // Handle items whether they are parsed objects (from context fix) or still need checking
      const items = Array.isArray(inv.items) ? inv.items : [];
      items.forEach(item => {
        const itemTotal = (item.price || 0) * (item.quantity || 1);
        if (item.type === 'product') {
          productsTotal += itemTotal;
        } else {
          servicesTotal += itemTotal;
        }
      });
    });

    return [
      { name: 'خدمات', value: servicesTotal },
      { name: 'منتجات', value: productsTotal }
    ].filter(i => i.value > 0);
  }, [filteredInvoices]);

  // Calculate Expenses by Category
  const expensesByData = React.useMemo(() => {
    const categories: { [key: string]: number } = {};
    filteredExpenses.forEach(exp => {
      const cat = exp.category || 'other';
      categories[cat] = (categories[cat] || 0) + exp.amount;
    });

    // Translation map for categories
    const catMap: { [key: string]: string } = {
      'rent': 'إيجار',
      'tools': 'أدوات',
      'electricity': 'كهرباء',
      'supplies': 'مستلزمات',
      'salary': 'رواتب',
      'marketing': 'تسويق',
      'maintenance': 'صيانة',
      'other': 'أخرى'
    };

    return Object.entries(categories).map(([key, value]) => ({
      name: catMap[key] || key,
      value
    })).sort((a, b) => b.value - a.value);
  }, [filteredExpenses]);




  const handleExport = () => {
    // Sales Data
    const salesData = filteredInvoices.map(inv => ({
      'رقم الفاتورة': inv.invoiceNumber || inv.id.slice(-6).toUpperCase(),
      'التاريخ': new Date(inv.createdAt).toLocaleDateString('ar-EG'),
      'العميل': inv.customerName || 'عميل نقدي',
      'الإجمالي': inv.total,
      'النوع': 'مبيعات'
    }));

    // Expenses Data
    const expensesData = filteredExpenses.map(exp => ({
      'البند': exp.title || exp.description,
      'المبلغ': exp.amount,
      'التصنيف': exp.category,
      'التاريخ': new Date(exp.date).toLocaleDateString('ar-EG'),
      'النوع': 'مصروفات'
    }));
    
    exportMultipleSheets([
      { data: salesData, sheetName: 'المبيعات' },
      { data: expensesData, sheetName: 'المصروفات' }
    ], `Financial_Report_${startDate}_to_${endDate}`);
  };

  return (
    <div className="p-8 space-y-8 bg-muted/30 min-h-full animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-accent" />
            التقارير التحليلية
          </h1>
          <p className="text-muted-foreground">عرض وتحليل الأداء المالي والتشغيلي للصالون</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-card p-1 rounded-xl shadow-sm border px-3">
            <span className="text-sm text-muted-foreground font-medium">من:</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border-0 bg-transparent h-9 w-auto focus-visible:ring-0 p-0"
            />
            <span className="text-sm text-muted-foreground font-medium mx-2">إلى:</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border-0 bg-transparent h-9 w-auto focus-visible:ring-0 p-0"
            />
          </div>
          <Button onClick={handleExport} className="gap-2 rounded-xl bg-accent hover:bg-accent/90 shadow-lg shadow-accent/20">
            <Download className="w-4 h-4" />
            تصدير Excel
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-0 shadow-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-emerald-100 font-medium">إجمالي الإيرادات</p>
                <h3 className="text-4xl font-black mt-2 tracking-tighter">{formatCurrency(totalRevenue)}</h3>
              </div>
              <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-0 shadow-xl bg-gradient-to-br from-rose-500 to-rose-600 text-white">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-rose-100 font-medium">إجمالي المصروفات</p>
                <h3 className="text-4xl font-black mt-2 tracking-tighter">{formatCurrency(totalExpenses)}</h3>
              </div>
              <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
                <TrendingDown className="w-6 h-6" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-0 shadow-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white">
          <CardContent className="p-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-blue-100 font-medium">صافي الربح</p>
                <h3 className="text-4xl font-black mt-2 tracking-tighter">{formatCurrency(totalRevenue - totalExpenses)}</h3>
              </div>
              <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
                <FileText className="w-6 h-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Sales by Category */}
        <Card className="border-0 shadow-xl bg-card/70 backdrop-blur">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-accent" />
              المبيعات حسب الفئة
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={salesByData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {salesByData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Expenses Breakdown */}
        <Card className="border-0 shadow-xl bg-card/70 backdrop-blur">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-destructive" />
              تحليل المصروفات
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={expensesByData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'transparent' }} />
                <Bar dataKey="value" fill="hsl(var(--accent))" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Busy Hours Heatmap */}
      <Card className="border-0 shadow-xl bg-card/70 backdrop-blur">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-orange-500" />
            أوقات الذروة (Heatmap)
          </CardTitle>
          <CardDescription>توزيع الفواتير حسب ساعات اليوم</CardDescription>
        </CardHeader>
        <CardContent className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={(() => {
                const hours = Array(24).fill(0).map((_, i) => ({ 
                  hour: i, 
                  label: i > 12 ? `${i-12} م` : `${i} ص`,
                  count: 0 
                }));
                
                filteredInvoices.forEach(inv => {
                  const h = new Date(inv.createdAt).getHours();
                  if (hours[h]) hours[h].count++;
                });
                
                // Filter to show only hours with activity or reasonable range (e.g., 9am to 11pm) if preferrable
                // For now showing all active hours
                return hours.filter(h => h.count > 0 || (h.hour >= 9 && h.hour <= 23));
              })()}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip 
                cursor={{ fill: 'transparent' }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-popover border text-popover-foreground p-2 rounded shadow-sm text-sm">
                        <p className="font-bold mb-1">{payload[0].payload.label}</p>
                        <p>{payload[0].value} فاتورة</p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="count" fill="#f97316" radius={[4, 4, 0, 0]} name="عدد الفواتير" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Transaction History */}
      <Card className="border-0 shadow-xl bg-card/70 backdrop-blur">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>سجل العمليات الأخير</CardTitle>
            <CardDescription>آخر 10 عمليات مبيعات ومصروفات</CardDescription>
          </div>
          <div className="relative w-64">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="بحث في العمليات..." 
              className="pr-10 rounded-xl bg-muted/50 border-0"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {filteredInvoices.slice(0, 5).map((inv, idx) => (
              <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-muted/50 border border-transparent hover:border-accent/10 transition-all group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center text-accent group-hover:scale-110 transition-transform">
                    <Receipt className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-bold flex items-center gap-2">
                      مبيعات - {inv.customerName || 'عميل نقدي'}
                      <Badge variant="outline" className="text-[10px] bg-emerald-100 text-emerald-700 border-0">إيراد</Badge>
                    </div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-4 mt-1">
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(inv.createdAt).toLocaleDateString('ar-EG')}</span>
                      <span>#{inv.id.slice(-6).toUpperCase()}</span>
                    </div>
                  </div>
                </div>
                <div className="text-left flex items-center gap-6">
                  <div className="text-xl font-black text-emerald-600">{formatCurrency(inv.total)}</div>
                  <Button variant="ghost" size="icon" className="group-hover:text-accent opacity-0 group-hover:opacity-100 transition-all">
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ReportsPage;
