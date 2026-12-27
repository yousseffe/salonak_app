import { toLocalDateString } from '@/lib/localDate';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useInvoice } from '@/contexts/InvoiceContext';
import { useExpenses } from '@/contexts/ExpensesContext';
import { useCustomers } from '@/contexts/CustomersContext';
import { useProducts } from '@/contexts/ProductsContext';
import { dashboardApi, DashboardStats } from '@/lib/ipc-api';
import { ar, formatCurrency } from '@/lib/translations';
import {
  TrendingUp,
  Users,
  Wallet,
  Receipt,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Download,
  Eye,
  Package,
  AlertTriangle,
  Loader2,
  Clock
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

const DashboardPage = () => {
  const { invoices, getTodayInvoices, isLoading: invoicesLoading } = useInvoice();
  const { expenses, isLoading: expensesLoading } = useExpenses();
  const { customers, isLoading: customersLoading } = useCustomers();
  const { products, getLowStockProducts, isLoading: productsLoading } = useProducts();
  const navigate = useNavigate();
  const [showServicesDetail, setShowServicesDetail] = React.useState(false);
  const [showProductsDetail, setShowProductsDetail] = React.useState(false);

  // Fetch dashboard stats from IPC
  const { data: dashboardStats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: async () => {
      return await dashboardApi.getStats();
    },
    staleTime: 30000,
  });

  const isLoading = invoicesLoading || expensesLoading || customersLoading || productsLoading || statsLoading;

  const todayInvoices = getTodayInvoices();
  const lowStockProducts = getLowStockProducts();

  // Use API data or fallback to calculated data
  const todaySales = dashboardStats?.totalRevenue ?? todayInvoices.reduce((sum, inv) => sum + inv.total, 0);
  const todayExpenses = dashboardStats?.totalExpenses ?? expenses.filter(e => {
    const today = new Date();
    const expDate = new Date(e.date);
    return expDate.toDateString() === today.toDateString();
  }).reduce((sum, e) => sum + e.amount, 0);
  const netProfit = dashboardStats?.netProfit ?? (todaySales - todayExpenses);

  // Generate chart data from recent invoices (last 7 days)
  const chartData = React.useMemo(() => {
    const days: { [key: string]: { sales: number; expenses: number } } = {};
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

    // Initialize last 7 days
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = toLocalDateString(date);
      days[key] = { sales: 0, expenses: 0 };
    }

    // Aggregate invoice data
    if (dashboardStats?.recentInvoices) {
      dashboardStats.recentInvoices.forEach(inv => {
        const invoiceData = typeof inv === 'object' ? inv : inv;
        const date = toLocalDateString(invoiceData.createdAt);
        if (days[date]) {
          days[date].sales += invoiceData.total || 0;
        }
      });
    }

    return Object.entries(days).map(([date, data]) => ({
      name: dayNames[new Date(date).getDay()],
      sales: data.sales,
      expenses: data.expenses
    }));
  }, [dashboardStats?.recentInvoices]);

  const stats = [
    {
      label: ar.todaysSales,
      value: formatCurrency(todaySales),
      icon: TrendingUp,
      color: 'bg-emerald-500',
      trend: todaySales > 0 ? '+12%' : '0%',
      trendUp: todaySales > 0
    },
    {
      label: ar.invoicesToday,
      value: (dashboardStats?.invoiceCount ?? todayInvoices.length).toString(),
      icon: Receipt,
      color: 'bg-blue-500',
      trend: `+${dashboardStats?.invoiceCount ?? todayInvoices.length}`,
      trendUp: true
    },
    {
      label: ar.customers,
      value: (dashboardStats?.customerCount ?? customers.length).toString(),
      icon: Users,
      color: 'bg-violet-500',
      trend: '+2',
      trendUp: true
    },
    {
      label: ar.netProfit,
      value: formatCurrency(netProfit),
      icon: Wallet,
      color: netProfit >= 0 ? 'bg-amber-500' : 'bg-red-500',
      trend: netProfit >= 0 ? '+' : '-',
      trendUp: netProfit >= 0
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 animate-spin text-accent" />
          <p className="text-muted-foreground">جاري تحميل البيانات...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">{ar.dashboard}</h1>
          <p className="text-muted-foreground">أهلاً بك مجدداً، إليك ملخص أداء الصالون اليوم.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="gap-2 rounded-xl">
            <Calendar className="w-4 h-4" />
            اليوم
          </Button>
          <Button
            className="gap-2 rounded-xl bg-gradient-to-l from-accent to-accent/80 shadow-lg shadow-accent/20"
            onClick={() => navigate('/reports')}
          >
            <Download className="w-4 h-4" />
            التقارير
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, idx) => (
          <Card key={idx} className="border-0 shadow-xl overflow-hidden group hover:scale-[1.02] transition-all duration-300">
            <CardContent className="p-6 relative">
              <div className="flex justify-between items-start">
                <div className={cn("p-3 rounded-2xl text-white shadow-lg", stat.color)}>
                  <stat.icon className="w-6 h-6" />
                </div>
                {stat.trend && (
                  <Badge variant="secondary" className={cn(
                    "flex items-center gap-1 border-0",
                    stat.trendUp ? "text-emerald-600 bg-emerald-100/50" : "text-destructive bg-destructive/10"
                  )}>
                    {stat.trend}
                    {stat.trendUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  </Badge>
                )}
              </div>
              <div className="mt-4">
                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                <p className="text-3xl font-black mt-1 tracking-tight">{stat.value}</p>
              </div>
              <div className={cn("absolute -right-4 -bottom-4 w-24 h-24 rounded-full opacity-10 transition-transform group-hover:scale-150 duration-700", stat.color)} />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Low Stock Alert */}
      {lowStockProducts.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-900">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-amber-500 text-white">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-amber-800 dark:text-amber-200">تنبيه: منتجات منخفضة المخزون</p>
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  يوجد {lowStockProducts.length} منتج يحتاج إعادة تخزين
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="border-amber-300 text-amber-700 hover:bg-amber-100"
                onClick={() => navigate('/products')}
              >
                <Package className="w-4 h-4 mr-2" />
                عرض المنتجات
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart */}
        <Card className="lg:col-span-2 border-0 shadow-2xl bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>تحليل المبيعات</CardTitle>
            <CardDescription>مقارنة بين المبيعات والمصروفات خلال الأسبوع</CardDescription>
          </CardHeader>
          <CardContent className="h-[350px] pr-0">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '16px',
                      border: 'none',
                      boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                      backgroundColor: 'white',
                      direction: 'rtl'
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="hsl(var(--accent))"
                    strokeWidth={4}
                    fillOpacity={1}
                    fill="url(#colorSales)"
                    name="المبيعات"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                <p>لا توجد بيانات للعرض</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Profit Analysis Table */}
        <Card className="lg:col-span-3 border-0 shadow-2xl bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>تحليل الربحية التفصيلي (اليوم)</CardTitle>
            <CardDescription>
              تفاصيل المبيعات والتكاليف والعمولات وصافي الربح للمنتجات والخدمات
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dashboardStats?.detailedStats ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left rtl:text-right">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/50 rounded-lg">
                    <tr>
                      <th className="px-6 py-3 rounded-r-lg">النوع</th>
                      <th className="px-6 py-3">المبيعات</th>
                      <th className="px-6 py-3">التكلفة</th>
                      <th className="px-6 py-3">العمولات</th>
                      <th className="px-6 py-3 rounded-l-lg">صافي الربح</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      className="bg-card border-b hover:bg-muted/20 transition-colors cursor-pointer group"
                      onClick={() => setShowServicesDetail(true)}
                    >
                      <td className="px-6 py-4 font-bold flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-blue-100 text-blue-600">
                          <Users className="w-4 h-4" />
                        </div>
                        <span className="group-hover:text-blue-600 transition-colors">الخدمات</span>
                        <Eye className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </td>
                      <td className="px-6 py-4 font-medium">{formatCurrency(dashboardStats.detailedStats.services.revenue)}</td>
                      <td className="px-6 py-4 text-muted-foreground">{formatCurrency(dashboardStats.detailedStats.services.cost)}</td>
                      <td className="px-6 py-4 text-red-500 font-medium">-{formatCurrency(dashboardStats.detailedStats.services.commission)}</td>
                      <td className="px-6 py-4 font-bold text-emerald-600 bg-emerald-50/50 rounded-lg">
                        {formatCurrency(dashboardStats.detailedStats.services.profit)}
                      </td>
                    </tr>
                    <tr
                      className="bg-card border-b hover:bg-muted/20 transition-colors cursor-pointer group"
                      onClick={() => setShowProductsDetail(true)}
                    >
                      <td className="px-6 py-4 font-bold flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-amber-100 text-amber-600">
                          <Package className="w-4 h-4" />
                        </div>
                        <span className="group-hover:text-amber-600 transition-colors">المنتجات</span>
                        <Eye className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </td>
                      <td className="px-6 py-4 font-medium">{formatCurrency(dashboardStats.detailedStats.products.revenue)}</td>
                      <td className="px-6 py-4 text-red-500 font-medium">-{formatCurrency(dashboardStats.detailedStats.products.cost)}</td>
                      <td className="px-6 py-4 text-red-500 font-medium">-{formatCurrency(dashboardStats.detailedStats.products.commission)}</td>
                      <td className="px-6 py-4 font-bold text-emerald-600 bg-emerald-50/50 rounded-lg">
                        {formatCurrency(dashboardStats.detailedStats.products.profit)}
                      </td>
                    </tr>
                    <tr className="bg-muted/30 font-bold border-t-2 border-primary/10">
                      <td className="px-6 py-4">الإجمالي</td>
                      <td className="px-6 py-4 text-primary">
                        {formatCurrency(dashboardStats.detailedStats.services.revenue + dashboardStats.detailedStats.products.revenue)}
                      </td>
                      <td className="px-6 py-4 text-destructive">
                        -{formatCurrency(dashboardStats.detailedStats.services.cost + dashboardStats.detailedStats.products.cost)}
                      </td>
                      <td className="px-6 py-4 text-destructive">
                        -{formatCurrency(dashboardStats.detailedStats.services.commission + dashboardStats.detailedStats.products.commission)}
                      </td>
                      <td className="px-6 py-4 text-lg text-emerald-600">
                        {formatCurrency(dashboardStats.detailedStats.services.profit + dashboardStats.detailedStats.products.profit)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">جاري تحميل البيانات...</div>
            )}
          </CardContent>
        </Card>

        {/* Recent Invoices */}
        <Card className="border-0 shadow-2xl bg-card/50 backdrop-blur">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>أخر الفواتير</CardTitle>
              <CardDescription>أخر 5 عمليات تمت اليوم</CardDescription>
            </div>
            <Button variant="ghost" size="sm" className="text-accent font-bold" onClick={() => navigate('/')}>
              شاهد الكل
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {todayInvoices.slice(0, 5).map((inv, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-2xl bg-muted/30 hover:bg-muted transition-colors cursor-pointer group"
                onClick={() => navigate(`/invoice/${inv.id}`)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-background flex items-center justify-center border shadow-sm group-hover:text-accent transition-colors">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">{inv.customerName || 'عميل نقدي'}</p>
                    <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-tighter">
                      #{inv.invoiceNumber || inv.id.slice(-6)}
                    </p>
                  </div>
                </div>
                <div className="text-left">
                  <p className="text-sm font-black text-accent">{formatCurrency(inv.total)}</p>
                  <div className="flex items-center gap-1 justify-end text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                    <Eye className="w-3 h-3" />
                  </div>
                </div>
              </div>
            ))}
            {todayInvoices.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground opacity-50">
                <Receipt className="w-12 h-12 mb-2" />
                <p className="text-sm">لا توجد فواتير اليوم</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Services Detail Dialog */}
      <Dialog open={showServicesDetail} onOpenChange={setShowServicesDetail}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>تفاصل خدمات اليوم</DialogTitle>
            <DialogDescription>
              سجل تفصيلي لجميع الخدمات المنفذة اليوم ({dashboardStats?.todayServiceDetails?.length || 0} خدمة)
            </DialogDescription>
          </DialogHeader>

          {/* Summary Cards */}
          {dashboardStats?.todayServiceDetails && dashboardStats.todayServiceDetails.length > 0 && (
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="bg-blue-50/50 border border-blue-100 p-4 rounded-xl">
                <p className="text-xs text-blue-600 font-medium mb-1">إجمالي المبيعات</p>
                <p className="text-xl font-bold text-blue-700">
                  {formatCurrency(dashboardStats.todayServiceDetails.reduce((acc, item) => acc + item.price, 0))}
                </p>
              </div>
              <div className="bg-red-50/50 border border-red-100 p-4 rounded-xl">
                <p className="text-xs text-red-600 font-medium mb-1">إجمالي العمولات</p>
                <p className="text-xl font-bold text-red-700">
                  {formatCurrency(dashboardStats.todayServiceDetails.reduce((acc, item) => acc + item.commission, 0))}
                </p>
              </div>
              <div className="bg-emerald-50/50 border border-emerald-100 p-4 rounded-xl">
                <p className="text-xs text-emerald-600 font-medium mb-1">صافي الربح</p>
                <p className="text-xl font-bold text-emerald-700">
                  {formatCurrency(dashboardStats.todayServiceDetails.reduce((acc, item) => acc + (item.price - item.commission), 0))}
                </p>
              </div>
            </div>
          )}

          <div className="border rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-sm text-left rtl:text-right">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground font-medium">
                <tr>
                  <th className="px-4 py-3">الوقت</th>
                  <th className="px-4 py-3">الفاتورة</th>
                  <th className="px-4 py-3">الخدمة</th>
                  <th className="px-4 py-3">الموظف</th>
                  <th className="px-4 py-3">السعر</th>
                  <th className="px-4 py-3">العمولة</th>
                  <th className="px-4 py-3">الصافي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dashboardStats?.todayServiceDetails?.length ? (
                  dashboardStats.todayServiceDetails.map((item, idx) => (
                    <tr key={idx} className="bg-card hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground flex items-center gap-2">
                        <div className="p-1 rounded bg-muted">
                          <Clock className="w-3 h-3" />
                        </div>
                        {new Date(item.time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        <span className="bg-muted px-1.5 py-0.5 rounded">#{item.invoiceNumber || item.invoiceId?.slice(-6)}</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{item.serviceName}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="font-normal bg-slate-50 text-slate-700 border-slate-200">
                          {item.employeeName}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-bold">{formatCurrency(item.price)}</td>
                      <td className="px-4 py-3 text-red-600 font-medium">-{formatCurrency(item.commission)}</td>
                      <td className="px-4 py-3 text-emerald-600 font-bold bg-emerald-50/30">
                        {formatCurrency(item.price - item.commission)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="p-3 rounded-full bg-muted">
                          <Receipt className="w-6 h-6 opacity-50" />
                        </div>
                        <p>لا توجد خدمات منفذة اليوم</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {/* Products Detail Dialog */}
      <Dialog open={showProductsDetail} onOpenChange={setShowProductsDetail}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>تفاصل مبيعات المنتجات اليوم</DialogTitle>
            <DialogDescription>
              سجل تفصيلي لجميع المنتجات المباعة اليوم ({dashboardStats?.todayProductDetails?.length || 0} منتج)
            </DialogDescription>
          </DialogHeader>

          {/* Summary Cards */}
          {dashboardStats?.todayProductDetails && dashboardStats.todayProductDetails.length > 0 && (
            <div className="grid grid-cols-4 gap-4 mb-4">
              <div className="bg-amber-50/50 border border-amber-100 p-4 rounded-xl">
                <p className="text-xs text-amber-600 font-medium mb-1">المبيعات</p>
                <p className="text-xl font-bold text-amber-700">
                  {formatCurrency(dashboardStats.todayProductDetails.reduce((acc, item) => acc + item.price, 0))}
                </p>
              </div>
              <div className="bg-gray-50/50 border border-gray-100 p-4 rounded-xl">
                <p className="text-xs text-gray-600 font-medium mb-1">التكلفة</p>
                <p className="text-xl font-bold text-gray-700">
                  {formatCurrency(dashboardStats.todayProductDetails.reduce((acc, item) => acc + item.cost, 0))}
                </p>
              </div>
              <div className="bg-red-50/50 border border-red-100 p-4 rounded-xl">
                <p className="text-xs text-red-600 font-medium mb-1">العمولات</p>
                <p className="text-xl font-bold text-red-700">
                  {formatCurrency(dashboardStats.todayProductDetails.reduce((acc, item) => acc + item.commission, 0))}
                </p>
              </div>
              <div className="bg-emerald-50/50 border border-emerald-100 p-4 rounded-xl">
                <p className="text-xs text-emerald-600 font-medium mb-1">صافي الربح</p>
                <p className="text-xl font-bold text-emerald-700">
                  {formatCurrency(dashboardStats.todayProductDetails.reduce((acc, item) => acc + item.profit, 0))}
                </p>
              </div>
            </div>
          )}

          <div className="border rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-sm text-left rtl:text-right">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground font-medium">
                <tr>
                  <th className="px-4 py-3">الوقت</th>
                  <th className="px-4 py-3">الفاتورة</th>
                  <th className="px-4 py-3">المنتج</th>
                  <th className="px-4 py-3">الكمية</th>
                  <th className="px-4 py-3">السعر</th>
                  <th className="px-4 py-3">التكلفة</th>
                  <th className="px-4 py-3">الربح</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dashboardStats?.todayProductDetails?.length ? (
                  dashboardStats.todayProductDetails.map((item, idx) => (
                    <tr key={idx} className="bg-card hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground flex items-center gap-2">
                        <div className="p-1 rounded bg-muted">
                          <Clock className="w-3 h-3" />
                        </div>
                        {new Date(item.time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        <span className="bg-muted px-1.5 py-0.5 rounded">#{item.invoiceNumber || item.invoiceId?.slice(-6)}</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{item.productName}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant="secondary" className="font-mono bg-amber-100 text-amber-800 border-amber-200">
                          x{item.quantity}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-bold">{formatCurrency(item.price)}</td>
                      <td className="px-4 py-3 text-red-600">-{formatCurrency(item.cost)}</td>
                      <td className="px-4 py-3 text-emerald-600 font-bold bg-emerald-50/30">
                        {formatCurrency(item.profit)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="p-3 rounded-full bg-muted">
                          <Package className="w-6 h-6 opacity-50" />
                        </div>
                        <p>لا توجد منتجات مباعة اليوم</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DashboardPage;
