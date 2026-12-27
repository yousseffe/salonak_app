import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customerApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Types
export interface Customer {
  _id: string;
  phone: string;
  name?: string;
  email?: string;
  visitCount: number;
  totalSpent: number;
  lastVisit?: Date;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
}

export interface CustomerQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: 'name' | 'phone' | 'visitCount' | 'totalSpent' | 'lastVisit' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  isActive?: boolean;
}

export interface CreateCustomerInput {
  phone: string;
  name?: string;
  email?: string;
  notes?: string;
}

export interface UpdateCustomerInput extends Partial<CreateCustomerInput> {}

// Query keys
export const customerKeys = {
  all: ['customers'] as const,
  lists: () => [...customerKeys.all, 'list'] as const,
  list: (query: CustomerQuery) => [...customerKeys.lists(), query] as const,
  details: () => [...customerKeys.all, 'detail'] as const,
  detail: (id: string) => [...customerKeys.details(), id] as const,
  top: (limit: number) => [...customerKeys.all, 'top', limit] as const,
};

// Hooks
export const useCustomers = (query: CustomerQuery = {}) => {
  return useQuery({
    queryKey: customerKeys.list(query),
    queryFn: async () => {
      const result = await customerApi.getAll(query);
      return result;
    },
    staleTime: 30000,
  });
};

export const useCustomer = (id: string) => {
  return useQuery({
    queryKey: customerKeys.detail(id),
    queryFn: async () => {
      return await customerApi.getById(id);
    },
    enabled: !!id,
  });
};

export const useCustomerByPhone = (phone: string) => {
  return useQuery({
    queryKey: ['customer', 'phone', phone],
    queryFn: async () => {
      return await customerApi.getByPhone(phone);
    },
    enabled: !!phone && phone.length >= 11,
  });
};

export const useTopCustomers = (limit: number = 10) => {
  return useQuery({
    queryKey: customerKeys.top(limit),
    queryFn: async () => {
      return await customerApi.getTop(limit);
    },
  });
};

export const useCreateCustomer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateCustomerInput) => {
      return await customerApi.create(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      toast.success('تم إضافة العميل بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل إضافة العميل');
    },
  });
};

export const useUpdateCustomer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data: input }: { id: string; data: UpdateCustomerInput }) => {
      return await customerApi.update(id, input);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({ queryKey: customerKeys.detail(variables.id) });
      toast.success('تم تحديث بيانات العميل');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل تحديث العميل');
    },
  });
};

export const useDeleteCustomer = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await customerApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      toast.success('تم حذف العميل');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل حذف العميل');
    },
  });
};

// Export functions - Note: These would need to be implemented in IPC if needed
export const exportCustomersToExcel = async () => {
  toast.info('هذه الميزة غير متاحة حالياً في وضع سطح المكتب');
};

export const exportCustomersToPdf = async () => {
  toast.info('هذه الميزة غير متاحة حالياً في وضع سطح المكتب');
};
