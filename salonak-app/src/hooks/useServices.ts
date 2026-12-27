import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { servicesApi } from '@/lib/ipc-api';
import type { ServiceData } from '@/lib/ipc-api';
import { toast } from 'sonner';

export interface Service {
  _id: string; // Mongoose ID
  name: string;
  nameAr: string;
  price: number;
  icon: string;
  categoryId?: string;
  category?: string | any; // To support both ID string and populated object
  duration?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// For frontend components that expect 'id' property
export interface ServiceUI extends Omit<Service, '_id'> {
  id: string;
}

export const useServices = () => {
  const queryClient = useQueryClient();

  const { data: services, isLoading, refetch } = useQuery({
    queryKey: ['services'],
    queryFn: async () => {
      const data = await servicesApi.getAll();
      console.log('Raw services data:', data);
      // Map _id or id for frontend compatibility
      return (data || []).map((s: ServiceData) => ({
        ...s,
        id: s.id,
        _id: s.id,
        // Ensure categoryId is populated from category if needed
        categoryId: s.categoryId || s.category,
      })) as ServiceUI[];
    },
    staleTime: 60000,
  });

  const createService = useMutation({
    mutationFn: async (newService: Partial<Service>) => {
      return await servicesApi.create(newService);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast.success('تم إضافة الخدمة بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل إضافة الخدمة');
    },
  });

  const updateService = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Service> }) => {
      return await servicesApi.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast.success('تم تحديث الخدمة بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل تحديث الخدمة');
    },
  });

  const deleteService = useMutation({
    mutationFn: async (id: string) => {
      await servicesApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] });
      toast.success('تم حذف الخدمة بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل حذف الخدمة');
    },
  });

  return {
    services: services || [],
    isLoading,
    createService,
    updateService,
    deleteService,
    refetch,
  };
};
