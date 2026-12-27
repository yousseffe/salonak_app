import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { bookingsAPI } from "@/services/api";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { BookingsTable } from "@/components/admin/BookingsTable";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

const AdminBookings = () => {
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const { data: bookingsResponse, isLoading } = useQuery({
    queryKey: ["bookings", filterStatus],
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: () => bookingsAPI.getAll(filterStatus !== "all" ? { status: filterStatus } : {}),
  });

  const bookings = bookingsResponse?.data || [];

  const handleExportExcel = async () => {
    try {
      toast.info("جاري تحضير ملف Excel...");
      const response = await bookingsAPI.exportExcel();

      const blob = new Blob([response as any], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `bookings-export-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();

      toast.success("تم تحميل الملف بنجاح");
    } catch (error) {
      console.error(error);
      toast.error("فشل تصدير الملف");
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-8" dir="rtl">
        {/* Header - Instant Render */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-arabic">الحجوزات</h1>
            <p className="text-muted-foreground text-sm mt-1 font-arabic">
              {isLoading ? "جاري جلب الحجوزات..." : `${bookings.length} حجز مسجل في النظام.`}
            </p>
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            <Button variant="outline" onClick={handleExportExcel} className="gap-2 w-full sm:w-auto">
              <FileSpreadsheet className="h-4 w-4 text-green-600" />
              تصدير Excel
            </Button>
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap gap-2 pb-2">
          {["all", "pending", "confirmed", "completed", "cancelled"].map((status) => (
            <Button
              key={status}
              variant={filterStatus === status ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterStatus(status)}
              className="capitalize"
            >
              {status === "all" ? "الكل" :
                status === "pending" ? "قيد الانتظار" :
                  status === "confirmed" ? "مؤكد" :
                    status === "completed" ? "مكتمل" : "ملغي"}
            </Button>
          ))}
        </div>

        {/* Table or Skeleton */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <BookingsTable bookings={bookings} />
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminBookings;
