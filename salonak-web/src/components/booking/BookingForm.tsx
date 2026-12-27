import { useState } from "react";
import { Service, bookingsAPI } from "@/services/api";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar"; // Assuming this is available
import { toast } from "sonner";
import { CheckCircle2, Loader2, Calendar as CalendarIcon, Phone } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";

interface Props {
  service: Service;
}

export const BookingForm = ({ service }: Props) => {
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState<Date | undefined>();
  const [success, setSuccess] = useState(false);

  const createBookingMutation = useMutation({
    mutationFn: (data: any) => bookingsAPI.create(data),
    onSuccess: () => {
      setSuccess(true);
      toast.success("تم تأكيد الحجز بنجاح!");
    },
    onError: (error: any) => {
      toast.error(error.message || "حدث خطأ أثناء الحجز");
    }
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Check if date is disabled (past date or unavailable day of week)
  const isDateDisabled = (day: Date) => {
    // Disable past dates
    if (day < today) return true;

    // Disable days not in availableDays array
    // service.availableDays contains indices (0=Sunday, 1=Monday...)
    return !service.availableDays.includes(day.getDay());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !date) {
      toast.error("يرجى إدخال رقم الهاتف واختيار تاريخ");
      return;
    }

    createBookingMutation.mutate({
      serviceId: service._id,
      phone: phone.trim(),
      bookingDate: format(date, 'yyyy-MM-dd'), // Send as string to backend
      status: 'pending'
    });
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center space-y-4 bg-green-50 rounded-xl border border-green-100 p-8 animate-in fade-in zoom-in duration-500">
        <div className="bg-green-100 p-4 rounded-full">
          <CheckCircle2 className="h-10 w-10 text-green-600" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-green-800 font-arabic">تم تأكيد الحجز!</h3>
          <p className="text-green-700 mt-2 font-arabic text-lg">
            شكراً لك، سيتم تأكيد موعدك قريباً.
          </p>
          <div className="mt-6 p-4 bg-white rounded-lg shadow-sm w-full max-w-xs mx-auto text-right space-y-2 border">
            <div className="flex justify-between items-center text-sm">
              <span className="font-bold">{phone}</span>
              <span className="text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" /> الهاتف</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="font-bold">{date && format(date, "EEEE, d MMMM", { locale: ar })}</span>
              <span className="text-muted-foreground flex items-center gap-1"><CalendarIcon className="w-3 h-3" /> الموعد</span>
            </div>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => { setSuccess(false); setDate(undefined); setPhone(""); }}
          className="mt-6"
        >
          حجز موعد آخر
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" dir="rtl">

      <div className="space-y-3">
        <Label className="text-base font-semibold flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-primary" />
          اختر الموعد المناسب
        </Label>
        <div className="border rounded-xl p-4 bg-white shadow-sm flex justify-center">
          <Calendar
            mode="single"
            selected={date}
            onSelect={setDate}
            disabled={isDateDisabled}
            fromDate={today}
            className="rounded-md"
            modifiersClassNames={{
              selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
            }}
          />
        </div>
      </div>

      <div className="space-y-3">
        <Label htmlFor="phone" className="text-base font-semibold flex items-center gap-2">
          <Phone className="w-4 h-4 text-primary" />
          رقم الهاتف للتواصل
        </Label>
        <Input
          id="phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="05XXXXXXXX"
          className="text-left text-lg h-12"
          disabled={createBookingMutation.isPending}
        />
        <p className="text-xs text-muted-foreground mr-1">
          * سيتم استخدام هذا الرقم للتواصل وتأكيد الحجز
        </p>
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full text-lg h-12 font-bold shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-shadow"
        disabled={createBookingMutation.isPending || !date || !phone.trim()}
      >
        {createBookingMutation.isPending ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            جاري الحجز...
          </>
        ) : (
          "تأكيد الحجز الآن"
        )}
      </Button>
    </form>
  );
};
