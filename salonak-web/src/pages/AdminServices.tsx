import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { servicesAPI, Service } from "@/services/api";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { ServiceCard } from "@/components/admin/ServiceCard";
import { Button } from "@/components/ui/button";
import { Plus, Package } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

const AdminServices = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Fetch services without staleTime or gcTime overhead
  const { data: servicesResponse, isLoading } = useQuery({
    queryKey: ["services"],
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: () => servicesAPI.getAll(),
  });

  const services = servicesResponse?.data || [];

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => servicesAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      toast.success("تم حذف الخدمة بنجاح");
    },
    onError: (error: any) => {
      toast.error(`حدث خطأ أثناء الحذف: ${error.message}`);
    },
  });

  const handleEdit = (service: Service) => {
    navigate(`/admin/services/edit/${service._id}`);
  };

  const handleDelete = (id: string) => {
    if (confirm("هل أنت متأكد من حذف هذه الخدمة؟")) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-8" dir="rtl">
        {/* Header - Instant Render */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold font-arabic">الخدمات</h1>
            <p className="text-muted-foreground text-sm mt-1 font-arabic">
              إدارة جميع الخدمات المتاحة للحجز.
            </p>
          </div>
          <Button onClick={() => navigate("/admin/services/new")} className="gap-2">
            <Plus className="h-4 w-4" /> خدمة جديدة
          </Button>
        </div>

        {/* Content or Skeleton */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-48 rounded-2xl" />
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center border rounded-lg bg-muted/10 border-dashed">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-5">
              <Package className="h-10 w-10 text-muted-foreground/50" />
            </div>
            <h3 className="text-xl font-semibold font-arabic">لا توجد خدمات بعد</h3>
            <p className="text-muted-foreground text-sm mt-2 max-w-sm font-arabic">
              ابدأ بإنشاء أول خدمة لتتمكن من استقبال الحجوزات.
            </p>
            <Button className="mt-6 gap-2" onClick={() => navigate("/admin/services/new")}>
              <Plus className="h-4 w-4" /> إنشاء خدمة
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((service) => (
              <ServiceCard
                key={service._id}
                service={service}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminServices;
