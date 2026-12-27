import React, { useState, useEffect } from 'react';
import { Pencil, FileText, Plus, Trash2, LayoutList, Calculator, Settings2, ShieldCheck, Wallet, ShoppingBag, Receipt, Percent, X, Users } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Invoice } from '@/types';
import { useEmployees } from '@/contexts/EmployeeContext';
import { useAccounts } from '@/contexts/AccountsContext';
import { toast } from 'sonner';
import { invoiceApi } from '@/lib/ipc-api';
import { formatCurrency } from '@/lib/translations';
import { useQueryClient } from '@tanstack/react-query';
import { useServices } from '@/hooks/useServices';
import { useProducts } from '@/hooks/useProducts';
import { useCustomers } from '@/hooks/useCustomers';

interface AdminEditInvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: any | null;
  onSuccess: () => void;
}

const AdminEditInvoiceModal: React.FC<AdminEditInvoiceModalProps> = ({
  open,
  onOpenChange,
  invoice,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const { activeEmployees } = useEmployees();
  const { getActiveAccounts, accounts } = useAccounts();
  const activeAccounts = getActiveAccounts();
  const { services } = useServices();
  const { data: productsData } = useProducts({ limit: 1000 });
  const products = productsData?.data || [];
  const { data: customersData } = useCustomers({ limit: 1000 });
  const customers = customersData?.data || [];
  
  const [items, setItems] = useState<any[]>([]);
  const [openComboboxIndex, setOpenComboboxIndex] = useState<number | null>(null);
  const [discount, setDiscount] = useState<{type: 'percentage'|'fixed', value: number} | null>(null);
  const [paymentBreakdown, setPaymentBreakdown] = useState<any[]>([]);
  
  // Customer states
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open && invoice) {
      setItems(JSON.parse(JSON.stringify(invoice.items || [])));
      setDiscount(invoice.discount ? { ...invoice.discount } : null);
      
      const breakdownSource = Array.isArray(invoice.payment?.breakdown) 
        ? invoice.payment.breakdown 
        : (Array.isArray(invoice.paymentBreakdown) ? invoice.paymentBreakdown : []);
        
      setPaymentBreakdown(JSON.parse(JSON.stringify(breakdownSource)));
      
      setCustomerId(invoice.customerId || null);
      setCustomerName(invoice.customerName || '');
      setCustomerPhone(invoice.customerPhone || '');
    }
  }, [open, invoice]);

  const subtotal = items.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);
  const discountAmount = discount ? (discount.type === 'percentage' ? (subtotal * Number(discount.value) / 100) : Number(discount.value)) : 0;
  const total = Math.max(0, subtotal - discountAmount);
  const paymentTotal = paymentBreakdown.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // Auto-sync payment amount if there's exactly one payment method
  useEffect(() => {
    if (paymentBreakdown.length === 1) {
      const currentAmount = Number(paymentBreakdown[0].amount || 0);
      if (Math.abs(currentAmount - total) > 0.01) {
        const newPx = [...paymentBreakdown];
        newPx[0].amount = total;
        setPaymentBreakdown(newPx);
      }
    }
  }, [total]);

  const handleAddItem = () => {
    setItems([...items, {
      id: `custom-${Date.now()}`,
      type: 'service',
      name: '',
      isCustom: false,
      price: 0,
      quantity: 1,
      employeeId: ''
    }]);
  };

  const handleRemoveItem = (index: number) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index][field] = value;
    
    // Assign employee name if employeeId changes
    if (field === 'employeeId') {
      const emp = activeEmployees.find(e => e.id === value);
      if (emp) newItems[index].employeeName = emp.name;
    }
    
    setItems(newItems);
  };

  const handleAddPayment = () => {
    const defaultAccount = accounts.find(a => a.type === 'cash') || accounts[0];
    setPaymentBreakdown([...paymentBreakdown, {
      method: defaultAccount?.type || 'cash',
      accountId: defaultAccount?.id || '',
      amount: Math.max(0, total - paymentTotal)
    }]);
  };

  const handleRemovePayment = (index: number) => {
    const newPx = [...paymentBreakdown];
    newPx.splice(index, 1);
    setPaymentBreakdown(newPx);
  };

  const handlePaymentChange = (index: number, field: string, value: any) => {
    const newPx = [...paymentBreakdown];
    newPx[index][field] = value;
    
    if (field === 'accountId') {
      const acc = accounts.find(a => a.id === value);
      if (acc) newPx[index].method = acc.type;
    }
    
    setPaymentBreakdown(newPx);
  };

  const handleSave = async () => {
    if (items.length === 0) {
      toast.error('يجب أن تحتوي الفاتورة على خدمة واحدة على الأقل');
      return;
    }

    if (Math.abs(paymentTotal - total) > 0.01) {
      toast.error(`المجموع المدفوع (${paymentTotal}) لا يطابق إجمالي الفاتورة (${total})`);
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        isDraft: false,
        items,
        discount,
        payment: {
          total,
          breakdown: paymentBreakdown
        },
        customerId,
        customerName,
        customerPhone,
      };

      await invoiceApi.update(invoice.id, payload);
      
      toast.success('تم تعديل الفاتورة بنجاح');
      
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['commissions'] });
      queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
      
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message || 'فشل تعديل الفاتورة');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[900px] max-h-[90vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="text-2xl font-black flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-yellow-600" />
            <div className="flex flex-col gap-1">
              <span>تعديل إداري شامل للفاتورة</span>
              <span className="text-sm font-normal text-muted-foreground">صلاحيات الإدارة لتعديل كافة تفاصيل الفاتورة وحفظ التناسق</span>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-8">
            
            {/* Customer Section */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-accent" />
                بيانات العميل
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 border rounded-xl bg-accent/5">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">العميل المسجل (اختياري)</Label>
                  <select 
                    className="w-full text-sm h-10 px-3 rounded-md border bg-background"
                    value={customerId || ''} 
                    onChange={(e) => {
                      const id = e.target.value;
                      setCustomerId(id || null);
                      const selected = customers.find((c: any) => c.id === id || c._id === id);
                      if (selected) {
                        setCustomerName(selected.name || '');
                        setCustomerPhone(selected.phone || '');
                      } else if (!id) {
                        setCustomerName('');
                        setCustomerPhone('');
                      }
                    }}
                  >
                    <option value="">-- عميل طيار / غير مسجل --</option>
                    {customers.map((c: any) => (
                      <option key={c.id || c._id} value={c.id || c._id}>{c.name || c.phone}</option>
                    ))}
                  </select>
                </div>
                
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">اسم العميل (في الفاتورة)</Label>
                  <Input 
                    value={customerName} 
                    onChange={(e) => setCustomerName(e.target.value)} 
                    placeholder="الاسم"
                  />
                </div>
                
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">رقم الهاتف (في الفاتورة)</Label>
                  <Input 
                    value={customerPhone} 
                    onChange={(e) => setCustomerPhone(e.target.value)} 
                    placeholder="رقم الهاتف"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-dashed" />

            {/* Items Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-accent" />
                  الأصناف والخدمات
                </h3>
                <Button size="sm" onClick={handleAddItem} className="gap-2">
                  <Plus className="w-4 h-4" /> إضافة صنف
                </Button>
              </div>

              <div className="space-y-3">
                {items.length === 0 ? (
                  <p className="text-center text-muted-foreground py-4">لا يوجد أصناف في هذه الفاتورة</p>
                ) : (
                  items.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-3 p-4 border rounded-xl bg-muted/20 items-center">
                      <div className="col-span-3 space-y-1">
                        <Label className="text-xs text-muted-foreground">الاسم</Label>
                        {item.isCustom ? (
                          <div className="relative">
                            <Input value={item.name} onChange={(e) => handleItemChange(index, 'name', e.target.value)} placeholder="اسم مخصص..." className="pl-8" />
                            <Button variant="ghost" size="icon" className="absolute left-0 top-0 h-full w-8 hover:bg-transparent" onClick={() => handleItemChange(index, 'isCustom', false)}>
                              <X className="w-4 h-4 text-muted-foreground" />
                            </Button>
                          </div>
                        ) : (
                          <Popover open={openComboboxIndex === index} onOpenChange={(open) => setOpenComboboxIndex(open ? index : null)}>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                role="combobox"
                                className={cn("w-full justify-between h-10 px-3 bg-background font-normal", !item.name && "text-muted-foreground")}
                              >
                                <span className="truncate">{item.name || "اختر الصنف..."}</span>
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[300px] p-0" align="start">
                              <Command>
                                <CommandInput placeholder="ابحث عن..." />
                                <CommandList>
                                  <CommandEmpty>لم يتم العثور على نتائج.</CommandEmpty>
                                  <CommandGroup>
                                    <CommandItem
                                      onSelect={() => {
                                         handleItemChange(index, 'isCustom', true);
                                         handleItemChange(index, 'name', 'عنصر مخصص');
                                         setOpenComboboxIndex(null);
                                      }}
                                    >
                                      <Check className="mr-2 h-4 w-4 opacity-0" />
                                      <span className="font-bold text-accent">مخصص (كتابة الاسم والسعر)</span>
                                    </CommandItem>
                                    
                                    {(item.type === 'service' ? services : products).map((opt: any) => (
                                      <CommandItem
                                        key={opt.id || opt._id}
                                        value={opt.name}
                                        onSelect={() => {
                                           handleItemChange(index, 'name', opt.name);
                                           handleItemChange(index, 'price', opt.price);
                                           if (item.type === 'product' && opt.id) {
                                               handleItemChange(index, 'productId', opt.id);
                                           } else if (item.type === 'service' && opt.id) {
                                               handleItemChange(index, 'serviceId', opt.id);
                                           }
                                           handleItemChange(index, 'isCustom', false);
                                           setOpenComboboxIndex(null);
                                        }}
                                      >
                                        <Check className={cn("mr-2 h-4 w-4", item.name === opt.name ? "opacity-100" : "opacity-0")} />
                                        {opt.name} - {formatCurrency(opt.price)}
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                        )}
                      </div>
                      <div className="col-span-2 space-y-1">
                        <Label className="text-xs text-muted-foreground">النوع</Label>
                        <select 
                          className="w-full text-sm h-10 px-3 rounded-md border bg-background"
                          value={item.type} 
                          onChange={(e) => handleItemChange(index, 'type', e.target.value)}
                        >
                          <option value="service">خدمة</option>
                          <option value="product">منتج</option>
                        </select>
                      </div>
                      <div className="col-span-2 space-y-1">
                        <Label className="text-xs text-muted-foreground">السعر القائم</Label>
                        <Input type="number" min="0" value={item.price} onChange={(e) => handleItemChange(index, 'price', Number(e.target.value))} />
                      </div>
                      <div className="col-span-1 space-y-1">
                        <Label className="text-xs text-muted-foreground">كمية</Label>
                        <Input type="number" min="1" value={item.quantity} onChange={(e) => handleItemChange(index, 'quantity', Number(e.target.value))} />
                      </div>
                      <div className="col-span-3 space-y-1">
                        <Label className="text-xs text-muted-foreground">الموظف</Label>
                        <select 
                          className="w-full text-sm h-10 px-3 rounded-md border bg-background"
                          value={item.employeeId || ''} 
                          onChange={(e) => handleItemChange(index, 'employeeId', e.target.value)}
                        >
                          <option value="">-- بدون --</option>
                          {activeEmployees.map(emp => (
                            <option key={emp.id} value={emp.id}>{emp.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <Button variant="ghost" size="icon" className="text-destructive mt-5" onClick={() => handleRemoveItem(index)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border-t border-dashed" />

            {/* Discount Section */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Percent className="w-5 h-5 text-accent" />
                الخصومات
              </h3>
              
              <div className="flex gap-4 items-end">
                <div className="space-y-1 w-48">
                  <Label>نوع الخصم</Label>
                  <select 
                    className="w-full text-sm h-10 px-3 rounded-md border bg-background"
                    value={discount?.type || 'none'} 
                    onChange={(e) => {
                      if (e.target.value === 'none') setDiscount(null);
                      else setDiscount({ type: e.target.value as any, value: discount?.value || 0 });
                    }}
                  >
                    <option value="none">بدون خصم</option>
                    <option value="fixed">مبلغ ثابت</option>
                    <option value="percentage">نسبة مئوية (%)</option>
                  </select>
                </div>
                {discount && (
                  <div className="space-y-1 w-48 animate-fade-in">
                    <Label>قيمة الخصم</Label>
                    <Input 
                      type="number" 
                      min="0"
                      value={discount.value} 
                      onChange={(e) => setDiscount({ ...discount, value: Number(e.target.value) })}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-dashed" />

            {/* Payment Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-accent" />
                  طرق تجزئة الدفع
                </h3>
                <Button size="sm" onClick={handleAddPayment} variant="secondary" className="gap-2">
                  <Plus className="w-4 h-4" /> إضافة طريقة دفع
                </Button>
              </div>

              <div className="space-y-3">
                {paymentBreakdown.length === 0 ? (
                  <p className="text-sm text-red-500 font-bold">يجب إضافة طريقة دفع واحدة على الأقل لسداد الفاتورة.</p>
                ) : (
                  paymentBreakdown.map((pay, index) => (
                    <div key={index} className="flex gap-3 items-center p-3 border rounded-xl bg-accent/5">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs text-muted-foreground">الحساب / الخزينة</Label>
                        <select 
                          className="w-full text-sm h-10 px-3 rounded-md border bg-background"
                          value={pay.accountId || ''} 
                          onChange={(e) => handlePaymentChange(index, 'accountId', e.target.value)}
                        >
                          <option value="">-- اختر الحساب --</option>
                          {accounts.map(acc => (
                            <option key={acc.id} value={acc.id}>{acc.name} ({acc.type})</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs text-muted-foreground">القيمة المسددة من الإجمالي</Label>
                        <Input type="number" min="0" value={pay.amount} onChange={(e) => handlePaymentChange(index, 'amount', Number(e.target.value))} />
                      </div>
                      <div className="w-10 flex justify-end">
                        <Button variant="ghost" size="icon" className="text-destructive mt-5" onClick={() => handleRemovePayment(index)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        </div>

        {/* Totals Footer */}
        <div className="bg-muted p-6 border-t font-mono">
          <div className="flex justify-between items-center mb-2">
            <span className="text-muted-foreground">الإجمالي الفرعي:</span>
            <span className="font-bold">{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex justify-between items-center mb-2 text-red-500">
            <span>الخصم:</span>
            <span className="font-bold">-{formatCurrency(discountAmount)}</span>
          </div>
          <div className="flex justify-between items-center text-xl pt-2 border-t font-black">
            <span>الصافي المطلوب:</span>
            <span className="text-accent">{formatCurrency(total)}</span>
          </div>
          <div className="flex justify-between items-center mt-2 pt-2 border-t">
            <span className="text-sm">المسدد في الحسابات:</span>
            <span className={`font-bold ${Math.abs(paymentTotal - total) > 0.01 ? 'text-red-500' : 'text-green-600'}`}>
              {formatCurrency(paymentTotal)}
            </span>
          </div>
          {Math.abs(paymentTotal - total) > 0.01 && (
            <div className="text-xs text-red-500 mt-1 animate-pulse">
              ⚠️ الزر معطل لأن إجمالي الفاتورة لا يساوي المبلغ الموزع على الحسابات. يرجى تعديل طرق تجزئة الدفع لتطابق الصافي.
            </div>
          )}
        </div>

        <DialogFooter className="p-4 border-t gap-2 sm:gap-0 bg-background">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            إلغاء التعديل
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || Math.abs(paymentTotal - total) > 0.01}
            className="bg-yellow-600 hover:bg-yellow-700 text-white font-bold gap-2"
          >
            {isSaving ? 'جاري تطبيق التعديل...' : 'حفظ ونشر التعديلات'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default AdminEditInvoiceModal;
