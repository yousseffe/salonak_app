import React, { useState, useEffect } from 'react';
import { Pencil, FileText, Plus, Trash2, LayoutList } from 'lucide-react';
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
import { ScrollArea } from '@/components/ui/scroll-area';

interface HeaderMeta {
  key: string;
  value: string;
}

interface EditInvoiceDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentNumber: string;
  currentHeaderMeta: HeaderMeta[];
  onSave: (newNumber: string, newHeaderMeta: HeaderMeta[]) => Promise<void>;
}

const EditInvoiceDetailsModal: React.FC<EditInvoiceDetailsModalProps> = ({
  open,
  onOpenChange,
  currentNumber,
  currentHeaderMeta,
  onSave,
}) => {
  const [invoiceNumber, setInvoiceNumber] = useState(currentNumber);
  const [headerMeta, setHeaderMeta] = useState<HeaderMeta[]>(currentHeaderMeta || []);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setInvoiceNumber(currentNumber);
      setHeaderMeta(currentHeaderMeta || []);
    }
  }, [open, currentNumber, currentHeaderMeta]);

  const handleAddMeta = () => {
    setHeaderMeta([...headerMeta, { key: '', value: '' }]);
  };

  const handleRemoveMeta = (index: number) => {
    const newMeta = [...headerMeta];
    newMeta.splice(index, 1);
    setHeaderMeta(newMeta);
  };

  const handleChangeMeta = (index: number, field: 'key' | 'value', value: string) => {
    const newMeta = [...headerMeta];
    newMeta[index] = { ...newMeta[index], [field]: value };
    setHeaderMeta(newMeta);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Filter out empty items
      const validMeta = headerMeta.filter(item => item.key.trim() !== '' && item.value.trim() !== '');
      await onSave(invoiceNumber, validMeta);
      onOpenChange(false);
    } catch (error) {
      console.error('Failed to update details:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <LayoutList className="w-5 h-5 text-accent" />
            تعديل بيانات الفاتورة
          </DialogTitle>
          <DialogDescription>
            تعديل رقم الفاتورة والبيانات الإضافية في الرأس
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Invoice Number */}
          <div className="space-y-2">
            <Label htmlFor="invoiceNumber" className="text-sm font-bold flex items-center gap-2">
              <Pencil className="w-4 h-4 text-accent" />
              رقم الفاتورة
            </Label>
            <Input
              id="invoiceNumber"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="font-mono text-lg"
              placeholder="INV-00000"
            />
          </div>

          <div className="border-t border-dashed my-2" />

          {/* Header Meta */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-bold flex items-center gap-2">
                <FileText className="w-4 h-4 text-accent" />
                بيانات إضافية (تظهر في رأس الفاتورة)
              </Label>
              <Button size="sm" variant="outline" onClick={handleAddMeta} className="text-xs h-8 gap-1">
                <Plus className="w-3 h-3" />
                إضافة حقل
              </Button>
            </div>

            <ScrollArea className="h-[200px] pr-4">
              {headerMeta.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
                  <span className="text-sm">لا توجد بيانات إضافية</span>
                  <span className="text-xs mt-1">اضغط على زر الإضافة لإدراج بيانات جديدة</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {headerMeta.map((item, index) => (
                    <div key={index} className="flex gap-2 items-start animate-fade-in">
                      <div className="w-1/3 space-y-1">
                         <Input
                           placeholder="العنوان (مثال: انستجرام)"
                           value={item.key}
                           onChange={(e) => handleChangeMeta(index, 'key', e.target.value)}
                           className="text-xs h-9"
                         />
                      </div>
                      <div className="w-1/2 space-y-1">
                         <Input
                           placeholder="القيمة (مثال: @username)"
                           value={item.value}
                           onChange={(e) => handleChangeMeta(index, 'value', e.target.value)}
                           className="text-xs h-9 font-mono"
                         />
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 text-destructive hover:bg-destructive/10"
                        onClick={() => handleRemoveMeta(index)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
           
           <div className="bg-blue-50/50 dark:bg-blue-950/20 p-3 rounded-lg flex gap-2 text-xs text-blue-600 dark:text-blue-400">
             <div className="shrink-0 mt-0.5">ℹ️</div>
             <div>
               هذه الحقول ستظهر في أعلى الفاتورة الحرارية أسفل اسم العميل. يمكنك استخدامها لإضافة روابط التواصل الاجتماعي أو ملاحظات هامة.
             </div>
           </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            إلغاء
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="bg-gradient-to-r from-accent to-accent/80"
          >
            {isSaving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditInvoiceDetailsModal;
