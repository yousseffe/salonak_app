import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { expenseApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Types
export interface Expense {
  _id: string;
  description: string;
  amount: number;
  category: string;
  date: Date;
  notes?: string;
  createdAt: Date;
}

export interface ExpenseQuery {
  page?: number;
  limit?: number;
  startDate?: string;
  endDate?: string;
  category?: string;
  minAmount?: number;
  maxAmount?: number;
}

export interface CreateExpenseInput {
  description: string;
  amount: number;
  category: string;
  date?: Date;
  notes?: string;
}

export interface UpdateExpenseInput extends Partial<CreateExpenseInput> {}

// Query keys
export const expenseKeys = {
  all: ['expenses'] as const,
  lists: () => [...expenseKeys.all, 'list'] as const,
  list: (query: ExpenseQuery) => [...expenseKeys.lists(), query] as const,
  details: () => [...expenseKeys.all, 'detail'] as const,
  detail: (id: string) => [...expenseKeys.details(), id] as const,
  summary: (startDate?: string, endDate?: string) => [...expenseKeys.all, 'summary', startDate, endDate] as const,
};

// Hooks
export const useExpenses = (query: ExpenseQuery = {}) => {
  return useQuery({
    queryKey: expenseKeys.list(query),
    queryFn: async () => {
      return await expenseApi.getAll(query);
    },
    staleTime: 30000,
  });
};

export const useExpense = (id: string) => {
  return useQuery({
    queryKey: expenseKeys.detail(id),
    queryFn: async () => {
      return await expenseApi.getById(id);
    },
    enabled: !!id,
  });
};

export const useExpenseSummary = (startDate?: string, endDate?: string) => {
  return useQuery({
    queryKey: expenseKeys.summary(startDate, endDate),
    queryFn: async () => {
      return await expenseApi.getSummary({ startDate, endDate });
    },
  });
};

export const useCreateExpense = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateExpenseInput) => {
      return await expenseApi.create(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('تم إضافة المصروف بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل إضافة المصروف');
    },
  });
};

export const useUpdateExpense = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data: input }: { id: string; data: UpdateExpenseInput }) => {
      return await expenseApi.update(id, input);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.all });
      queryClient.invalidateQueries({ queryKey: expenseKeys.detail(variables.id) });
      toast.success('تم تحديث المصروف');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل تحديث المصروف');
    },
  });
};

export const useDeleteExpense = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await expenseApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: expenseKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('تم حذف المصروف');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل حذف المصروف');
    },
  });
};
