import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useInvoice } from '@/contexts/InvoiceContext';
import { useAuth } from '@/contexts/AuthContext';
import { useInvoiceDetail } from '@/hooks/useInvoices';
import { useThermalPrint } from '@/hooks/useThermalPrint';
import { ar, formatCurrency } from '@/lib/translations';
import {
  Printer,
  ChevronRight,
  Calendar,
  Clock,
  User,
  Receipt,
  CheckCircle2,
  Share2,
  Package,
  Loader2,
  Edit3
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Invoice } from '@/types';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import EditInvoiceDateModal from '@/components/invoice/EditInvoiceDateModal';
import EditInvoiceDetailsModal from '@/components/invoice/EditInvoiceDetailsModal';
import AdminEditInvoiceModal from '@/components/invoice/AdminEditInvoiceModal';
import api from '@/lib/api';
import { invoiceApi } from '@/lib/ipc-api';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

// Label component helper
const Label = ({ className, children }: { className?: string, children: React.ReactNode }) => (
  <span className={className}>{children}</span>
);

const InvoiceDetailsPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { refetch: refetchAll } = useInvoice();
  const { data: invoice, isLoading, refetch } = useInvoiceDetail(id || '');
  const [showEditDateModal, setShowEditDateModal] = useState(false);
  const [showEditDetailsModal, setShowEditDetailsModal] = useState(false);
  const [showAdminEditModal, setShowAdminEditModal] = useState(false);
  console.log(invoice);
  // Thermal print hook
  const { isPrinting, printRegular, printThermal } = useThermalPrint();

  const handleUpdateDate = async (newDate: Date) => {
    if (!id) return;

    try {
      await invoiceApi.updateDate(id, newDate);

      toast.success('تم تحديث تاريخ الفاتورة بنجاح');

      // Refetch the specific invoice and the list
      await refetch();
      await refetchAll();
      await queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
    } catch (error) {
      toast.error('فشل تحديث تاريخ الفاتورة');
      throw error;
    }
  };

  const handleUpdateDetails = async (newNumber: string, newHeaderMeta: any[]) => {
    if (!id) return;

    try {
      await invoiceApi.updateNumber(id, newNumber);
      await invoiceApi.updateHeaderMeta(id, newHeaderMeta);

      toast.success('تم تحديث بيانات الفاتورة بنجاح');
      await refetch();
      await refetchAll();
    } catch (error: any) {
      toast.error(error.message || 'فشل تحديث البيانات');
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-accent" />
        <p className="mt-4 text-muted-foreground font-medium">جاري تحميل الفاتورة...</p>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <Receipt className="w-16 h-16 text-muted-foreground/30 mb-4" />
        <h2 className="text-xl font-bold">{ar.invoiceNotFound}</h2>
        <Button onClick={() => navigate('/')} className="mt-4">
          {ar.backToHome}
        </Button>
      </div>
    );
  }

  // Simple browser print (current page)
  const handleBrowserPrint = () => {
    window.print();
  };

  // Thermal printer optimized print
  const handleThermalPrint = async () => {
    if (id) {
      await printThermal(id);
    }
  };

  // Regular print via API (opens new window)
  const handleRegularPrint = async () => {
    if (id) {
      await printRegular(id);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto animate-fade-in">
      {/* Header Actions */}
      <div className="flex items-center justify-between mb-8 no-print">
        <Button variant="ghost" onClick={() => navigate('/')} className="gap-2">
          <ChevronRight className="w-4 h-4" />
          {ar.backToHome}
        </Button>
        <div className="flex gap-2">
          {/* Edit Date Button */}
          <Button
            variant="outline"
            className="gap-2 border-accent/30 hover:bg-accent/10"
            onClick={() => setShowEditDateModal(true)}
          >
            <Edit3 className="w-4 h-4" />
            تعديل التاريخ
          </Button>

          <Button
            variant="outline"
            className="gap-2 border-accent/30 hover:bg-accent/10"
            onClick={() => setShowEditDetailsModal(true)}
          >
            <Edit3 className="w-4 h-4" />
            تعديل البيانات
          </Button>

          {user?.role === 'admin' && (
            <Button
              variant="default"
              className="gap-2 bg-yellow-600 hover:bg-yellow-700 text-white"
              onClick={() => setShowAdminEditModal(true)}
            >
              <Edit3 className="w-4 h-4" />
              تعديل كامل للفاتورة
            </Button>
          )}

          <Button variant="outline" className="gap-2">
            <Share2 className="w-4 h-4" />
            مشاركة
          </Button>

          {/* Print Dropdown with multiple options */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                className="gap-2 bg-gradient-to-l from-accent to-accent/80"
                disabled={isPrinting}
              >
                {isPrinting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                طباعة
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={handleBrowserPrint} className="gap-2 cursor-pointer">
                <Printer className="w-4 h-4" />
                طباعة الصفحة
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleThermalPrint} className="gap-2 cursor-pointer">
                <Receipt className="w-4 h-4" />
                طباعة حرارية (80mm)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleRegularPrint} className="gap-2 cursor-pointer">
                <Receipt className="w-4 h-4" />
                طباعة إيصال
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Card className="shadow-2xl border-0 overflow-hidden print:shadow-none print:border">
        {/* Success Banner */}
        <div className="bg-gradient-to-l from-green-500/10 via-accent/10 to-transparent p-6 border-b border-accent/20 no-print">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center shadow-lg shadow-accent/20">
              <CheckCircle2 className="w-6 h-6 text-accent-foreground" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">تم إتمام الفاتورة بنجاح!</h2>
              <p className="text-muted-foreground text-sm">تم استخراج الفاتورة رقم #{invoice.id.slice(-8)}</p>
            </div>
          </div>
        </div>

        <CardContent className="p-8">
          {/* Shop Info */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-black tracking-tighter mb-1">صالون<span className="text-accent">ك</span></h1>
            <p className="text-muted-foreground text-sm">إدارة صالونات الحلاقة الذكية</p>
          </div>

          <div className="grid grid-cols-2 gap-8 mb-8">
            <div className="space-y-4">
              <div>
                <Label className="text-xs uppercase text-muted-foreground font-bold tracking-wider">رقم الفاتورة</Label>
                <div className="font-mono text-lg font-bold">
                  {invoice.invoiceNumber || `#${invoice.id.slice(-6).toUpperCase()}`}
                </div>
              </div>
              <div>
                <Label className="text-xs uppercase text-muted-foreground font-bold tracking-wider">التاريخ والوقت</Label>
                <div className="flex items-center gap-4 mt-1">
                  <div className="flex items-center gap-1.5 text-sm">
                    <Calendar className="w-4 h-4 text-accent" />
                    {new Date(invoice.createdAt).toLocaleDateString('ar-EG', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 text-sm">
                    <Clock className="w-4 h-4 text-accent" />
                    {new Date(invoice.createdAt).toLocaleTimeString('ar-EG', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="text-xs uppercase text-muted-foreground font-bold tracking-wider block">العميل</Label>
                <div className="flex items-center gap-2 mt-1">
                  <User className="w-4 h-4 text-accent" />
                  <span className="font-bold">
                    {invoice.customerName || invoice.customer?.name || 'عميل نقدي'}
                  </span>
                </div>
                {(invoice.customerPhone || invoice.customer?.phone) && (
                  <div className="text-sm text-muted-foreground">
                    {invoice.customerPhone || invoice.customer?.phone}
                  </div>
                )}
                {invoice.customer?.dateOfBirth && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(invoice.customer.dateOfBirth).toLocaleDateString('ar-EG')}
                  </div>
                )}
              </div>
              <div>
                <Badge variant="outline" className="bg-accent/5 border-accent/20 text-accent font-bold px-3 py-1">
                  مدفوع نقداً
                </Badge>
              </div>
            </div>
          </div>

          <Separator className="my-8" />

          {/* Items Table */}
          <div className="space-y-4">
            <div className="flex justify-between text-xs font-bold text-muted-foreground uppercase tracking-widest px-2">
              <span>الصنف</span>
              <div className="flex gap-4">
                <span className="w-32 text-start">الموظف</span>
                <span className="w-16 text-center">الكمية</span>
                <span className="w-24 text-start">المبلغ</span>
              </div>
            </div>

            <div className="space-y-3">
              {invoice.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center p-3 rounded-xl bg-muted/30 group transition-colors hover:bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-background flex items-center justify-center border shadow-sm">
                      {item.type === 'service' ? <Receipt className="w-5 h-5 text-accent" /> : <Package className="w-5 h-5 text-accent" />}
                    </div>
                    <div>
                      <div className="font-bold">{item.name}</div>
                      <div className="text-xs text-muted-foreground">{item.type === 'service' ? 'خدمة' : 'منتج'}</div>
                    </div>
                  </div>
                  <div className="flex gap-4 items-center">
                    <div className="w-32 text-start text-sm truncate flex items-center gap-1.5 text-muted-foreground" title={item.employeeName}>
                      <User className="w-3 h-3" />
                      {item.employeeName || '-'}
                    </div>
                    <span className="w-16 text-center font-medium">×{item.quantity}</span>
                    <span className="w-24 text-start font-bold text-accent">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 space-y-3 bg-muted/30 p-6 rounded-2xl">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground font-medium">المجموع الفرعي</span>
              <span className="font-bold">{formatCurrency(invoice.subtotal || invoice.total + (invoice.discountAmount || 0))}</span>
            </div>
            {invoice.discount && (
              <div className="flex justify-between text-sm text-green-600">
                <span className="font-medium">الخصم ({invoice.discount.type === 'percentage' ? `${invoice.discount.value}%` : 'مبلغ ثابت'})</span>
                <span className="font-bold">-{formatCurrency(invoice.discountAmount || 0)}</span>
              </div>
            )}
            <Separator className="bg-border/50" />
            <div className="flex justify-between items-center pt-2">
              <span className="text-xl font-black">{ar.total}</span>
              <span className="text-3xl font-black text-accent">{formatCurrency(invoice.total)}</span>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col items-center p-8 bg-muted/20 border-t border-dashed">
          <div className="text-center space-y-1">
            <p className="font-bold text-lg">{ar.thankYou}</p>
            <p className="text-sm text-muted-foreground">{ar.welcomeAgain}</p>
          </div>
          <div className="mt-6 font-mono text-[10px] text-muted-foreground opacity-50">
            {invoice.id}
          </div>
        </CardFooter>
      </Card>

      {/* Edit Date Modal */}
      <EditInvoiceDateModal
        open={showEditDateModal}
        onOpenChange={setShowEditDateModal}
        currentDate={invoice.createdAt}
        onSave={handleUpdateDate}
        invoiceNumber={invoice.invoiceNumber || `#${invoice.id.slice(-6).toUpperCase()}`}
      />

      <EditInvoiceDetailsModal
        open={showEditDetailsModal}
        onOpenChange={setShowEditDetailsModal}
        currentNumber={invoice.invoiceNumber || ''}
        currentHeaderMeta={invoice.headerMeta || []}
        onSave={handleUpdateDetails}
      />

      {user?.role === 'admin' && (
        <AdminEditInvoiceModal
          open={showAdminEditModal}
          onOpenChange={setShowAdminEditModal}
          invoice={invoice}
          onSuccess={() => {
            refetch();
            refetchAll();
          }}
        />
      )}
    </div>
  );
};

export default InvoiceDetailsPage;
