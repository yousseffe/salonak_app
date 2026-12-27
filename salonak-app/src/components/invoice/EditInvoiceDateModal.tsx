import { toLocalDateString } from '@/lib/localDate';
import React, { useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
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

interface EditInvoiceDateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentDate: Date;
  onSave: (newDate: Date) => Promise<void>;
  invoiceNumber?: string;
}

const EditInvoiceDateModal: React.FC<EditInvoiceDateModalProps> = ({
  open,
  onOpenChange,
  currentDate,
  onSave,
  invoiceNumber,
}) => {
  const [date, setDate] = useState(
    toLocalDateString(currentDate)
  );
  const [time, setTime] = useState(
    new Date(currentDate).toTimeString().slice(0, 5)
  );
  const [isSaving, setIsSaving] = useState(false);

  React.useEffect(() => {
    if (open && currentDate) {
      setDate(toLocalDateString(currentDate));
      setTime(new Date(currentDate).toTimeString().slice(0, 5));
    }
  }, [open, currentDate]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const newDateTime = new Date(`${date}T${time}`);
      await onSave(newDateTime);
      onOpenChange(false);
    } catch (error) {
      console.error('Failed to update date:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold flex items-center gap-2">
            <Calendar className="w-6 h-6 text-accent" />
            تعديل تاريخ الفاتورة
          </DialogTitle>
          <DialogDescription className="text-base">
            {invoiceNumber && (
              <span className="font-medium">
                الفاتورة رقم: <span className="text-foreground">{invoiceNumber}</span>
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Date Input */}
          <div className="space-y-2">
            <Label htmlFor="date" className="text-sm font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-accent" />
              التاريخ
            </Label>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="text-lg font-medium"
            />
          </div>

          {/* Time Input */}
          <div className="space-y-2">
            <Label htmlFor="time" className="text-sm font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-accent" />
              الوقت
            </Label>
            <Input
              id="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="text-lg font-medium"
            />
          </div>

          {/* Preview */}
          <div className="bg-muted/50 rounded-xl p-4 border-2 border-dashed border-muted-foreground/20">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
              معاينة التاريخ الجديد
            </p>
            <p className="text-lg font-bold text-foreground">
              {new Date(`${date}T${time}`).toLocaleDateString('ar-EG', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              الساعة: {new Date(`${date}T${time}`).toLocaleTimeString('ar-EG', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              })}
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
            className="w-full sm:w-auto"
          >
            إلغاء
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="w-full sm:w-auto bg-gradient-to-r from-accent to-accent/80"
          >
            {isSaving ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin ml-2" />
                جاري الحفظ...
              </>
            ) : (
              'حفظ التغييرات'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditInvoiceDateModal;
