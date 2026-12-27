import { toLocalDateString } from '@/lib/localDate';
import React, { useState } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api, { ApiResponse } from '@/lib/api';
import { Invoice, PaymentBreakdown } from '@/types';
import { ar, formatCurrency } from '@/lib/translations';
import { 
  Search, 
  Filter, 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight,
  Receipt,
  Download,
  Eye,
  ArrowUpDown,
  Wallet,
  Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface InvoicesResponse {
  data: Invoice[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

import { useInvoices } from '@/hooks/useInvoices';

import { invoiceApi } from '@/lib/ipc-api';
import { exportToExcel } from '@/lib/excel';
import { toast } from 'sonner';

import { useAuth } from '@/contexts/AuthContext';

import DraftsModal from '@/components/invoice/DraftsModal';

const InvoicesListPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [isDraftsOpen, setIsDraftsOpen] = useState(false);
  
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    paymentMethod: 'all',
    minTotal: '',
    maxTotal: '',
  });

  // ... (rest of queryParams)

  const queryParams = {
    page,
    limit,
    ...(filters.startDate && { startDate: new Date(filters.startDate).toISOString() }),
    ...(filters.endDate && { endDate: new Date(filters.endDate).toISOString() }),
    ...(filters.paymentMethod !== 'all' && { paymentMethod: filters.paymentMethod as any }),
    ...(filters.minTotal && { minTotal: Number(filters.minTotal) }),
    ...(filters.maxTotal && { maxTotal: Number(filters.maxTotal) }),
  };

  const { data, isLoading } = useInvoices(queryParams);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1); // Reset page on filter change
  };

  const handleExport = async () => {
    try {
      toast.loading('جاري تحضير التقرير...');
      const response = await invoiceApi.getAll({
        ...queryParams,
        limit: 10000
      });
      
      const invoices = response.data || [];
      
      const exportData = invoices.map((inv: any) => ({
        'رقم الفاتورة': inv.invoiceNumber || inv.id.slice(-6).toUpperCase(),
        'التاريخ': new Date(inv.createdAt).toLocaleDateString('ar-EG'),
        'وقت الفاتورة': new Date(inv.createdAt).toLocaleTimeString('ar-EG'),
        'العميل': inv.customerName || (typeof inv.customerId === 'object' ? (inv.customerId as any)?.name : '') || 'عميل محلي',
        'رقم الهاتف': inv.customerPhone || (typeof inv.customerId === 'object' ? (inv.customerId as any)?.phone : ''),
        'الإجمالي': inv.total,
        'الخصم': inv.discountAmount || 0,
        'الصافي': inv.subtotal || inv.total,
        'عدد الأصناف': Array.isArray(inv.items) ? inv.items.length : 0
      }));

      exportToExcel(exportData, `Invoices_Report_${toLocalDateString()}`);
      toast.dismiss();
      toast.success('تم تصدير التقرير بنجاح');
    } catch (error) {
      toast.dismiss();
      toast.error('فشل تصدير التقرير');
      console.error(error);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({ message: 'هل أنت متأكد من إلغاء هذه الفاتورة؟ سيتم تسجيل حركة عكسية في الحساب وإرجاع المخزون.', title: 'إلغاء فاتورة', confirmText: 'إلغاء الفاتورة', variant: 'danger' });
    if (confirmed) {
      try {
        await invoiceApi.void(id);
        toast.success('تم إلغاء الفاتورة وتسجيل الحركة العكسية');
        queryClient.invalidateQueries({ queryKey: ['invoices'] });
        queryClient.invalidateQueries({ queryKey: ['products'] });
        queryClient.invalidateQueries({ queryKey: ['accounts'] });
        queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
      } catch (error) {
        toast.error('فشل إلغاء الفاتورة');
        console.error(error);
      }
    }
  };

  // ... handleFilterChange

  return (
    <div className="p-6 space-y-6 animate-fade-in pb-20">
      <div className="flex flex-col md:flex-row justify-between gap-4 items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight">سجل الفواتير</h1>
          <p className="text-muted-foreground">عرض وإدارة جميع الفواتير السابقة</p>
        </div>
        <div className="flex gap-2">
           <Button variant="secondary" className="gap-2" onClick={() => setIsDraftsOpen(true)}>
             <Receipt className="w-4 h-4" />
             مسودات
           </Button>
          <Button variant="outline" className="gap-2" onClick={handleExport}>
            <Download className="w-4 h-4" />
            تصدير تقرير
          </Button>
        </div>
      </div>
      
      <DraftsModal open={isDraftsOpen} onOpenChange={setIsDraftsOpen} />

      {/* Filters Card */}
      <Card className="border-accent/10 shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="w-4 h-4 text-accent" />
            تصفية الفواتير
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground">من تاريخ</label>
              <Input 
                type="date" 
                className="text-right"
                value={filters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground">إلى تاريخ</label>
              <Input 
                type="date" 
                className="text-right"
                value={filters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground">طريقة الدفع</label>
              <Select 
                value={filters.paymentMethod}
                onValueChange={(val) => handleFilterChange('paymentMethod', val)}
              >
                <SelectTrigger className="text-right">
                  <SelectValue placeholder="الكل" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">الكل</SelectItem>
                  <SelectItem value="cash">نقدي</SelectItem>
                  <SelectItem value="instapay">إنستاباي</SelectItem>
                  <SelectItem value="vodafone_cash">فودافون كاش</SelectItem>
                  <SelectItem value="bank">حساب بنكي</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground">إجمالي الفاتورة</label>
              <div className="flex gap-2">
                <Input 
                  placeholder="من" 
                  type="number"
                  value={filters.minTotal}
                  onChange={(e) => handleFilterChange('minTotal', e.target.value)}
                />
                <Input 
                  placeholder="إلى" 
                  type="number"
                  value={filters.maxTotal}
                  onChange={(e) => handleFilterChange('maxTotal', e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Invoices Table */}
      <Card className="border-0 shadow-lg overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="text-right font-bold w-[140px]">رقم الفاتورة</TableHead>
              <TableHead className="text-right font-bold">التاريخ</TableHead>
              <TableHead className="text-right font-bold">العميل</TableHead>
              <TableHead className="text-center font-bold">الأصناف</TableHead>
              <TableHead className="text-right font-bold">الإجمالي</TableHead>
              <TableHead className="text-right font-bold">طريقة الدفع</TableHead>
              <TableHead className="text-center font-bold">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-8 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 mx-auto" /></TableCell>
                </TableRow>
              ))
            ) : (data?.data?.length ?? 0) === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-48 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Receipt className="w-8 h-8 opacity-20" />
                    <p>لا توجد فواتير مطابقة للشروط</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              data?.data?.map((invoice) => (
                <TableRow key={invoice.id} className="group hover:bg-muted/30 transition-colors">
                  <TableCell className="font-mono font-medium text-accent">
                    {invoice.invoiceNumber || `#${invoice.id.slice(-6).toUpperCase()}`}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-sm">
                        {new Date(invoice.createdAt).toLocaleDateString('ar-EG')}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(invoice.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {invoice.customerName || (typeof invoice.customerId === 'object' ? (invoice.customerId as any)?.name : '') || 'عميل محلي'}
                    </div>
                    {(invoice.customerPhone || (typeof invoice.customerId === 'object' ? (invoice.customerId as any)?.phone : '')) && (
                      <div className="text-xs text-muted-foreground">
                        {invoice.customerPhone || (typeof invoice.customerId === 'object' ? (invoice.customerId as any)?.phone : '')}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className="font-mono">
                      {invoice.items.length}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-bold text-base">
                    {formatCurrency(invoice.total)}
                  </TableCell>
                  <TableCell>
                    {invoice.payment?.breakdown && invoice.payment.breakdown.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        {invoice.payment.breakdown.map((p, idx) => (
                          <div key={`${invoice.id}-${p.method}-${idx}`} className="flex items-center gap-1 text-xs">
                            <Wallet className="w-3 h-3 text-muted-foreground" />
                            <span className="opacity-80">
                              {p.method === 'cash' ? 'نقدي' : 
                               p.method === 'instapay' ? 'إنستاباي' : 
                               p.method === 'vodafone_cash' ? 'فودافون' : 'بنك'}
                            </span>
                            <span className="font-mono opacity-60">({formatCurrency(p.amount)})</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Badge variant="secondary">نقدي</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => navigate(`/invoice/${invoice.id}`)}
                        className="hover:bg-accent hover:text-accent-foreground rounded-full transition-all"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      
                      {/* Admin Only Delete */}
                      {user?.role === 'admin' && (
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleDelete(invoice.id)}
                          className="hover:bg-destructive/10 hover:text-destructive rounded-full transition-all"
                          title="إلغاء الفاتورة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination Footer */}
        {data && data.meta && data.meta.totalPages > 1 && (
          <div className="p-4 border-t flex items-center justify-between bg-muted/20">
            <div className="text-sm text-muted-foreground">
              عرض {((page - 1) * limit) + 1} إلى {Math.min(page * limit, data.meta.total)} من {data.meta.total} فاتورة
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="gap-1 h-8"
              >
                <ChevronRight className="w-4 h-4" />
                السابق
              </Button>
              
              <div className="text-sm font-bold w-8 text-center">
                {page}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(data.meta.totalPages, p + 1))}
                disabled={page === data.meta.totalPages}
                className="gap-1 h-8"
              >
                التالي
                <ChevronLeft className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default InvoicesListPage;
