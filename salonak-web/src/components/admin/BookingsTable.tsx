import { useState } from "react";
import { Booking, bookingsAPI } from "@/services/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, CalendarDays, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ar } from "date-fns/locale";

interface BookingsTableProps {
  bookings: Booking[];
}

export const BookingsTable = ({ bookings }: BookingsTableProps) => {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => bookingsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast.success("تم حذف الحجز بنجاح");
    },
    onError: (error: any) => {
      toast.error(`خطأ: ${error.message}`);
    }
  });

  const handleDelete = (id: string) => {
    if (confirm("هل أنت متأكد من حذف هذا الحجز؟")) {
      deleteMutation.mutate(id);
    }
  };

  const getServiceName = (serviceId: any) => {
    if (typeof serviceId === 'object' && serviceId?.title) {
      return serviceId.title;
    }
    return serviceId ? "خدمة محذوفة أو غير معروفة" : "حجز عام";
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmed': return <Badge className="bg-green-500">مؤكد</Badge>;
      case 'completed': return <Badge className="bg-blue-500">مكتمل</Badge>;
      case 'cancelled': return <Badge variant="destructive">ملغي</Badge>;
      default: return <Badge variant="secondary">قيد الانتظار</Badge>;
    }
  };

  // Client-side filtering
  const filteredBookings = bookings.filter(b =>
    b.phone.includes(searchTerm) ||
    getServiceName(b.serviceId).includes(searchTerm)
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث برقم الهاتف أو نوع الحجز..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pr-9"
          />
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">الخدمة</TableHead>
              <TableHead className="text-right">العميل / الهاتف</TableHead>
              <TableHead className="text-right">التاريخ</TableHead>
              <TableHead className="text-right">الحالة</TableHead>
              <TableHead className="text-right"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredBookings.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <CalendarDays className="h-8 w-8 mb-2 opacity-20" />
                    <p>لا توجد حجوزات مطابقة</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredBookings.map((booking) => (
                <TableRow key={booking._id}>
                  <TableCell className="font-medium">
                    {getServiceName(booking.serviceId)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-mono text-sm">{booking.phone}</span>
                      {booking.customerName && <span className="text-xs text-muted-foreground">{booking.customerName}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col text-sm">
                      <span className="font-medium">
                        {format(new Date(booking.bookingDate), "dd MMM yyyy", { locale: ar })}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(booking.createdAt), "hh:mm a", { locale: ar })}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {getStatusBadge(booking.status)}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:text-red-600 hover:bg-red-50"
                      onClick={() => handleDelete(booking._id)}
                      disabled={deleteMutation.isPending}
                    >
                      {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
