import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInvoice } from '@/contexts/InvoiceContext';
import PaymentMethodSelector from '@/components/PaymentMethodSelector';
import { PaymentSplit } from '@/types/account';
import { 
  Trash2, 
  Printer, 
  Percent, 
  X, 
  Receipt,
  Clock,
  CheckCircle2,
  MessageCircle,
  Copy,
  Plus,
  Minus,
  ShoppingBag,
  Wallet,
  FileText
} from 'lucide-react';
import { toast } from 'sonner';
import { ar, formatCurrency } from '@/lib/translations';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const RECEIPT_CONFIG = {
  shopName: 'Salonak',
  shopNameAr: 'صالونك',
  address: 'القاهرة، مصر',
  phone: '01000000000',
  taxNumber: '123456789',
};

const ReceiptPreview = () => {
  const navigate = useNavigate();
  const { 
    currentInvoice, 
    increaseServiceQuantity,
    decreaseServiceQuantity,
    removeItemFromInvoice, 
    getSubtotal, 
    getTotal,
    setDiscount,
    setPaymentSplits,
    completeInvoice,
    saveAsDraft,
    clearInvoice,
    activeEditInvoiceId
  } = useInvoice();
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [discountValue, setDiscountValue] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const subtotal = getSubtotal();
  const total = getTotal();
  const discountAmount = subtotal - total;
  const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;
  const currentDate = new Date();

  const handleApplyDiscount = () => {
    const value = parseFloat(discountValue);
    if (value > 0) {
      setDiscount({ type: discountType, value });
      setShowDiscountModal(false);
      setDiscountValue('');
      toast.success('تم تطبيق الخصم!');
    }
  };

  const handlePaymentClick = () => {
    if (currentInvoice.items.length === 0) {
      toast.error(ar.addItemsFirst);
      return;
    }
    setShowPaymentModal(true);
  };

  const handlePaymentConfirm = async (paymentSplits: PaymentSplit[]) => {
    setShowPaymentModal(false);
    setPaymentSplits(paymentSplits);
    
    // Proceed with invoice completion
    setIsSubmitting(true);
    try {
      const completedInvoice = await completeInvoice(paymentSplits);
      
      if (completedInvoice) {
        toast.success(ar.invoiceCompleted);
        navigate(`/invoice/${completedInvoice.id}`);
      }
    } catch (error) {
      toast.error('حدث خطأ أثناء إنشاء الفاتورة');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePaymentCancel = () => {
    setShowPaymentModal(false);
  };

  const handleCopyReceipt = () => {
    const receiptText = `
${RECEIPT_CONFIG.shopNameAr}
${RECEIPT_CONFIG.address}
هاتف: ${RECEIPT_CONFIG.phone}

رقم الفاتورة: ${invoiceNumber}
التاريخ: ${currentDate.toLocaleDateString('ar-EG')}
الوقت: ${currentDate.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}

${currentInvoice.customerName ? `العميل: ${currentInvoice.customerName}` : ''}
الأصناف:
${currentInvoice.items.map(item => 
  `${item.name} ${item.quantity > 1 ? `(${item.quantity}×)` : ''} - ${formatCurrency(item.price * item.quantity)}`
).join('\n')}

الإجمالي: ${formatCurrency(total)}
    `.trim();

    navigator.clipboard.writeText(receiptText);
    toast.success('تم نسخ الفاتورة!');
  };

  const handleWhatsApp = () => {
    if (!currentInvoice.customerPhone) {
      toast.error('لا يوجد رقم هاتف للعميل');
      return;
    }

    const receiptText = encodeURIComponent(`
🏪 *${RECEIPT_CONFIG.shopNameAr}*
📋 *فاتورة رقم:* ${invoiceNumber}
💰 *الإجمالي:* ${formatCurrency(total)}
    `.trim());

    const phone = currentInvoice.customerPhone.replace(/^0/, '20');
    window.open(`https://wa.me/${phone}?text=${receiptText}`, '_blank');
  };

  return (
    <Card className="h-full flex flex-col shadow-2xl bg-card/50 backdrop-blur-xl border-accent/10 overflow-hidden">
      {/* Header */}
      <div className="p-6 pb-2 border-b border-accent/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-accent to-accent/70 flex items-center justify-center shadow-lg shadow-accent/20">
              <Receipt className="w-6 h-6 text-accent-foreground" />
            </div>
            <div>
              <h2 className="font-black text-xl tracking-tight">
                {activeEditInvoiceId ? 'تعديل فاتورة قائمة' : ar.currentInvoice}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <Badge variant="outline" className="text-[10px] font-bold border-accent/20 text-accent py-0">
                  {currentInvoice.items.length} {ar.items}
                </Badge>
                <span className="text-[10px] text-muted-foreground font-mono bg-muted px-1.5 rounded uppercase">
                  #{invoiceNumber.slice(-6)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Items Area */}
      <CardContent className="flex-1 overflow-y-auto px-4 py-4 space-y-2 scrollbar-none">
        {currentInvoice.items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground animate-fade-in py-12">
            <div className="w-20 h-20 rounded-full bg-muted/30 flex items-center justify-center mb-4">
              <ShoppingBag className="w-10 h-10 opacity-20" />
            </div>
            <p className="text-sm font-bold opacity-50">لم يتم إضافة أي خدمات أو منتجات</p>
            <p className="text-xs mt-1 opacity-40">ابدأ باختيار العناصر من القائمة</p>
          </div>
        ) : (
          currentInvoice.items.map((item, index) => (
            <div 
              key={item.id} 
              className="flex justify-between items-center p-3 rounded-2xl bg-card border border-transparent hover:border-accent/10 hover:shadow-lg hover:shadow-accent/5 transition-all duration-300 group animate-scale-in"
              style={{ animationDelay: `${index * 40}ms` }}
            >
              <div className="flex-1 flex gap-3 items-center">
                <div className="w-10 h-10 rounded-xl bg-muted/50 flex items-center justify-center group-hover:bg-accent/10 transition-colors">
                  {item.type === 'service' ? <Clock className="w-5 h-5 text-accent/70" /> : <ShoppingBag className="w-5 h-5 text-accent/70" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm tracking-wide">{item.name}</p>
                  </div>
                  <p className="text-[11px] text-muted-foreground font-medium">
                    {item.quantity} × {formatCurrency(item.price)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-black text-lg text-accent">
                  {formatCurrency(item.price * item.quantity)}
                </span>
                {item.type === 'service' && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => decreaseServiceQuantity(item.id)}
                      disabled={item.quantity <= 1}
                      aria-label={`تقليل عدد خدمة ${item.name}`}
                      title="تقليل عدد الخدمة"
                      className="h-8 w-8 rounded-lg text-muted-foreground hover:text-accent hover:bg-accent/10 transition-all disabled:opacity-30"
                    >
                      <Minus className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => increaseServiceQuantity(item.id)}
                      aria-label={`زيادة عدد خدمة ${item.name}`}
                      title="زيادة عدد الخدمة"
                      className="h-8 w-8 rounded-lg text-muted-foreground hover:text-accent hover:bg-accent/10 transition-all"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeItemFromInvoice(item.id)}
                  className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>

      {/* Summary Footer */}
      <div className="p-6 bg-accent/[0.03] border-t border-accent/10 rounded-t-[2rem] shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)]">
        {/* Subtotal & Discount Info */}
        <div className="space-y-3 mb-6">
          <div className="flex justify-between text-sm font-medium">
            <span className="text-muted-foreground uppercase tracking-widest text-[10px]">المجموع الفرعي</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          
          {currentInvoice.discount && (
            <div className="flex justify-between text-sm items-center animate-fade-in group">
              <span className="flex items-center gap-2 text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full text-[10px]">
                {ar.discount} ({currentInvoice.discount.type === 'percentage' ? `${currentInvoice.discount.value}%` : 'ثابت'})
                <X 
                  className="w-3 h-3 cursor-pointer hover:scale-125 transition-transform" 
                  onClick={() => setDiscount(null)}
                />
              </span>
              <span className="font-bold text-emerald-600">-{formatCurrency(discountAmount)}</span>
            </div>
          )}
          
          <div className="flex justify-between items-center pt-2">
            <span className="text-xl font-black">{ar.total}</span>
            <div className="text-right">
              <span className="text-4xl font-black text-accent tracking-tighter">
                {formatCurrency(total)}
              </span>
              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">شامل الضريبة</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-4 gap-3 mb-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowDiscountModal(true)}
            className="h-12 w-full rounded-2xl hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 transition-all shadow-sm"
          >
            <Percent className="w-5 h-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={handleCopyReceipt}
            disabled={currentInvoice.items.length === 0}
            className="h-12 w-full rounded-2xl hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm"
          >
            <Copy className="w-5 h-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={handleWhatsApp}
            disabled={!currentInvoice.customerPhone}
            className="h-12 w-full rounded-2xl hover:bg-green-50 hover:text-green-600 hover:border-green-200 transition-all shadow-sm"
          >
            <MessageCircle className="w-5 h-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={clearInvoice}
            disabled={currentInvoice.items.length === 0}
            className="h-12 w-full rounded-2xl hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-all shadow-sm"
          >
            <Trash2 className="w-5 h-5" />
          </Button>
        </div>
        
        {/* Save Draft Button */}
        <Button
            variant="ghost" 
            onClick={async () => {
                setIsSubmitting(true);
                await saveAsDraft();
                setIsSubmitting(false);
            }}
            disabled={currentInvoice.items.length === 0 || isSubmitting}
            className="w-full mb-3 h-12 rounded-xl border border-dashed border-accent/30 text-accent hover:bg-accent/5 hover:border-accent"
        >
            <FileText className="w-5 h-5 ml-2" />
            حفظ كمسودة
        </Button>

        {/* Main Action Button with Thermal Print */}
        <div className="flex gap-3">
          <Button
            onClick={handlePaymentClick}
            disabled={currentInvoice.items.length === 0 || isSubmitting}
            className="flex-1 h-16 rounded-[1.25rem] text-xl font-black bg-gradient-to-l from-accent to-accent/80 hover:scale-[1.02] shadow-2xl shadow-accent/20 transition-all duration-300 flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
          >
            {isSubmitting ? (
              <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                <Wallet className="w-5 h-5 text-accent-foreground" />
              </div>
            )}
            {isSubmitting ? 'جاري الحفظ...' : (activeEditInvoiceId ? 'تحديث الفاتورة والدفع' : 'اختيار طريقة الدفع')}
          </Button>
          <Button
            variant="outline"
            onClick={handlePaymentClick}
            disabled={currentInvoice.items.length === 0 || isSubmitting}
            className="h-16 w-16 rounded-[1.25rem] border-2 border-accent/30 hover:border-accent hover:bg-accent/10 transition-all shadow-lg"
          >
            <Printer className="w-6 h-6 text-accent" />
          </Button>
        </div>
      </div>

      {/* Discount Modal */}
      <Dialog open={showDiscountModal} onOpenChange={setShowDiscountModal}>
        <DialogContent className="sm:max-w-[400px] rounded-[2rem] border-0 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">{ar.addDiscount}</DialogTitle>
            <DialogDescription className="font-medium">اختر نوع الخصم وأدخل القيمة المناسبة</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-5 py-6">
            <div className="grid grid-cols-2 gap-4">
              <Button
                type="button"
                variant={discountType === 'percentage' ? 'default' : 'outline'}
                onClick={() => setDiscountType('percentage')}
                className={cn(
                  "h-24 flex-col gap-2 rounded-3xl transition-all duration-300",
                  discountType === 'percentage' ? "bg-accent shadow-xl shadow-accent/20 scale-105" : "hover:scale-105"
                )}
              >
                <Percent className="w-8 h-8" />
                <span className="font-bold">{ar.percentage}</span>
              </Button>
              <Button
                type="button"
                variant={discountType === 'fixed' ? 'default' : 'outline'}
                onClick={() => setDiscountType('fixed')}
                className={cn(
                  "h-24 flex-col gap-2 rounded-3xl transition-all duration-300",
                  discountType === 'fixed' ? "bg-accent shadow-xl shadow-accent/20 scale-105" : "hover:scale-105"
                )}
              >
                <span className="text-2xl font-black">{ar.currencySymbol}</span>
                <span className="font-bold">{ar.fixed}</span>
              </Button>
            </div>

            <div className="relative">
              <Input
                type="number"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === 'percentage' ? 'أدخل النسبة %' : `أدخل المبلغ ${ar.currencySymbol}`}
                className="h-16 text-2xl font-black rounded-2xl bg-muted/50 border-0 focus-visible:ring-accent"
                dir="ltr"
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold opacity-50">
                {discountType === 'percentage' ? '%' : ar.currencySymbol}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-3 sm:flex-col">
            <Button
              onClick={handleApplyDiscount}
              className="w-full h-14 rounded-2xl bg-accent text-lg font-black shadow-lg shadow-accent/20"
            >
              تطبيق الخصم
            </Button>
            <Button
              variant="ghost"
              onClick={() => setShowDiscountModal(false)}
              className="w-full rounded-2xl h-12 text-muted-foreground hover:text-foreground font-bold"
            >
              إلغاء
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment Method Selector Modal */}
      <PaymentMethodSelector
        totalAmount={total}
        onConfirm={handlePaymentConfirm}
        onCancel={handlePaymentCancel}
        open={showPaymentModal}
      />
    </Card>
  );
};

export default ReceiptPreview;
