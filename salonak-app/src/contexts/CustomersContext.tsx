import React, { createContext, useContext, ReactNode, useState } from 'react';
import { useAuth } from './AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customerApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Types - exported for use in other components
export interface Customer {
  id: string;
  phone: string;
  name?: string;
  email?: string;
  visitCount: number;
  totalSpent: number;
  lastVisit?: Date;
  notes?: string;
  dateOfBirth?: Date | string;
  isActive: boolean;
  createdAt: Date;
}

export interface CustomerQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: 'name' | 'phone' | 'visitCount' | 'totalSpent' | 'lastVisit' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  isActive?: boolean;
}

export interface PaginatedCustomersResponse {
  data: Customer[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UpdateCustomerData {
  phone?: string;
  name?: string;
  email?: string;
  notes?: string;
  dateOfBirth?: Date | string;
}

interface CustomersContextType {
  customers: Customer[];
  isLoading: boolean;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  queryParams: CustomerQueryParams;
  setQueryParams: (params: CustomerQueryParams) => void;
  findCustomerByPhone: (phone: string) => Promise<Customer | null>;
  addCustomer: (phone: string, name?: string, email?: string, notes?: string, dateOfBirth?: Date | string) => Promise<Customer | undefined>;
  updateCustomer: (id: string, data: UpdateCustomerData) => Promise<Customer | undefined>;
  deleteCustomer: (id: string) => Promise<void>;
  updateCustomerVisit: (customerId: string, amount: number) => Promise<void>;
  searchCustomers: (query: string) => Promise<Customer[]>;
  refetch: () => void;
}

const CustomersContext = createContext<CustomersContextType | undefined>(undefined);

export const CustomersProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  const [queryParams, setQueryParams] = useState<CustomerQueryParams>({
    page: 1,
    limit: 12,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  // Fetch customers from API with pagination
  const { data: customersResponse, isLoading, refetch } = useQuery({
    queryKey: ['customers', queryParams],
    queryFn: async () => {
      const response = await customerApi.getAll({
        page: queryParams.page,
        limit: queryParams.limit,
        search: queryParams.search,
        sortBy: queryParams.sortBy,
        sortOrder: queryParams.sortOrder,
        isActive: queryParams.isActive,
      });
      
      const mappedData = (response.data || []).map((c: any) => ({
        ...c,
        id: c._id || c.id,
        createdAt: new Date(c.createdAt),
        lastVisit: c.lastVisit ? new Date(c.lastVisit) : undefined,
        dateOfBirth: c.dateOfBirth ? new Date(c.dateOfBirth) : undefined,
      })) as Customer[];

      return {
        data: mappedData,
        meta: response.meta || {
          page: 1,
          limit: 12,
          total: 0,
          totalPages: 0,
        },
      } as PaginatedCustomersResponse;
    },
    enabled: isAuthenticated,
    staleTime: 30000,
  });

  const customers = customersResponse?.data || [];
  const pagination = customersResponse?.meta || {
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  };

  // Find customer by phone (API call for accurate search)
  const findCustomerByPhone = async (phone: string): Promise<Customer | null> => {
    try {
      const data = await customerApi.getByPhone(phone);
      if (data) {
        return {
          ...data,
          id: data._id || (data as any).id,
          createdAt: new Date(data.createdAt),
          lastVisit: data.lastVisit ? new Date(data.lastVisit) : undefined,
          dateOfBirth: (data as any).dateOfBirth ? new Date((data as any).dateOfBirth) : undefined,
        } as Customer;
      }
      return null;
    } catch (error) {
      return null;
    }
  };

  // Create customer mutation
  const createCustomerMutation = useMutation({
    mutationFn: async (customerData: { phone: string; name?: string; email?: string; notes?: string; dateOfBirth?: Date | string }) => {
      const data = await customerApi.create(customerData);
      return {
        ...data,
        id: data._id || (data as any).id,
        createdAt: new Date(data.createdAt),
      } as Customer;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('تم إضافة العميل بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء إضافة العميل');
    },
  });

  const addCustomer = async (
    phone: string, 
    name?: string, 
    email?: string, 
    notes?: string,
    dateOfBirth?: Date | string
  ): Promise<Customer | undefined> => {
    const result = await createCustomerMutation.mutateAsync({ phone, name, email, notes, dateOfBirth });
    return result;
  };

  // Update customer mutation
  const updateCustomerMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateCustomerData }) => {
      // Need to cast to any because UpdateCustomerData includes dateOfBirth which might not be in the exact partial type expected by ipc-api if strict
      const response = await customerApi.update(id, data as any);
      return {
        ...response,
        id: response._id || (response as any).id,
        createdAt: new Date(response.createdAt),
      } as Customer;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('تم تحديث العميل بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء تحديث العميل');
    },
  });

  const updateCustomer = async (id: string, data: UpdateCustomerData): Promise<Customer | undefined> => {
    const result = await updateCustomerMutation.mutateAsync({ id, data });
    return result;
  };

  // Delete customer mutation (soft delete)
  const deleteCustomerMutation = useMutation({
    mutationFn: async (id: string) => {
      await customerApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('تم حذف العميل بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء حذف العميل');
    },
  });

  const deleteCustomer = async (id: string): Promise<void> => {
    await deleteCustomerMutation.mutateAsync(id);
  };

  // Update customer visit mutation
  const updateCustomerVisit = async (customerId: string, amount: number): Promise<void> => {
    // The backend handles visit count updates when invoices are created
    // Just refetch the customers to get updated data
    await refetch();
  };

  const searchCustomers = async (query: string): Promise<Customer[]> => {
    try {
      const response = await customerApi.getAll({ search: query, limit: 5 });
      return (response.data || []).map((c: any) => ({
        ...c,
        id: c._id || c.id,
        createdAt: new Date(c.createdAt),
        lastVisit: c.lastVisit ? new Date(c.lastVisit) : undefined,
        dateOfBirth: c.dateOfBirth ? new Date(c.dateOfBirth) : undefined,
      })) as Customer[];
    } catch (error) {
      console.error("Search error:", error);
      return [];
    }
  };

  return (
    <CustomersContext.Provider
      value={{
        customers,
        isLoading,
        pagination,
        queryParams,
        setQueryParams,
        findCustomerByPhone,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        updateCustomerVisit,
        searchCustomers,
        refetch,
      }}
    >
      {children}
    </CustomersContext.Provider>
  );
};

export const useCustomers = () => {
  const context = useContext(CustomersContext);
  if (!context) throw new Error('useCustomers must be used within CustomersProvider');
  return context;
};
