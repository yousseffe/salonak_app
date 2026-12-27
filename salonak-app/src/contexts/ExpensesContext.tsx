import React, { createContext, useContext, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { expenseApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Types
export type ExpenseCategory = 'rent' | 'tools' | 'electricity' | 'supplies' | 'salary' | 'marketing' | 'maintenance' | 'other';

export interface Expense {
  id: string;
  title: string;
  description?: string;
  amount: number;
  category: ExpenseCategory;
  date: Date;
  notes?: string;
  accountId?: string;
  isRecurring?: boolean;
  isActive?: boolean;
  createdAt?: Date;
}

interface ExpensesContextType {
  expenses: Expense[];
  isLoading: boolean;
  addExpense: (expense: Omit<Expense, 'id'>) => Promise<void>;
  getTodayExpenses: () => Expense[];
  getWeekExpenses: () => Expense[];
  getMonthExpenses: () => Expense[];
  getTotalExpenses: (expenses: Expense[]) => number;
  getExpensesGroupedByDay: (expenses: Expense[]) => Map<string, Expense[]>;
  categories: ExpenseCategory[];
  refetch: () => void;
  updateExpense: (id: string, data: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
}

const ExpensesContext = createContext<ExpensesContextType | undefined>(undefined);

const categories: ExpenseCategory[] = ['rent', 'tools', 'electricity', 'supplies', 'salary', 'marketing', 'maintenance', 'other'];

export const ExpensesProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();

  const { isAuthenticated } = useAuth();

  // Fetch expenses from API
  const { data: expensesData, isLoading, refetch } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => {
      // IPC API returns { data: Expense[], meta: { ... } }
      const response = await expenseApi.getAllPages();
      
      // response is { data: Expense[], meta: { ... } }
      const expensesArray = response?.data || [];
      
      const mapped = expensesArray.map((e: any) => ({
        ...e,
        id: e._id || e.id,
        // Backend stores description, amount, category, date, notes
        // Frontend expects 'title' but backend calls it 'description'
        title: e.description || 'مصروف', // Map description to title as failover
        date: new Date(e.date),
        createdAt: new Date(e.createdAt)
      })) as Expense[];
      
      // Sort manually by date desc since API might not support it explicitly in IPC types yet
      return mapped.sort((a, b) => b.date.getTime() - a.date.getTime());
    },
    enabled: isAuthenticated,
    staleTime: 30000,
  });

  const expenses = expensesData || [];

  // Create expense mutation
  const createExpenseMutation = useMutation({
    mutationFn: async (expense: Omit<Expense, 'id'>) => {
      // expenseApi.create expects: { description: string; amount: number; category: string; date?: Date; notes?: string }
      // The frontend 'expense' object has 'title', 'description'?, 'category', 'amount', 'date', 'notes'?.
      // We should map 'title' to 'description' for the backend if description is empty, or vice versa.
      const payload = {
        description: expense.title || expense.description || '', 
        amount: expense.amount,
        category: expense.category,
        date: expense.date,
        notes: expense.notes,
        accountId: expense.accountId
      };
      
      const data = await expenseApi.create(payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('تم إضافة المصروف بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء إضافة المصروف');
    },
  });

  const addExpense = async (expense: Omit<Expense, 'id'>) => {
    await createExpenseMutation.mutateAsync(expense);
  };

  // Update expense mutation
  const updateExpenseMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Expense> }) => {
      // Map frontend 'title' to backend 'description'
      const payload: any = { ...data };
      
      if (payload.title) {
        payload.description = payload.title;
        delete payload.title;
      }
      
      // Clean up other fields if needed
      delete payload.id;
      delete payload.createdAt;
      
      const result = await expenseApi.update(id, payload);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('تم تحديث المصروف بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء تحديث المصروف');
    },
  });

  const updateExpense = async (id: string, data: Partial<Expense>) => {
    await updateExpenseMutation.mutateAsync({ id, data });
  };

  // Delete expense mutation
  const deleteExpenseMutation = useMutation({
    mutationFn: async (id: string) => {
      await expenseApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('تم حذف المصروف بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء حذف المصروف');
    },
  });

  const deleteExpense = async (id: string) => {
    await deleteExpenseMutation.mutateAsync(id);
  };

  const getTodayExpenses = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return expenses.filter(exp => {
      const expDate = new Date(exp.date);
      expDate.setHours(0, 0, 0, 0);
      return expDate.getTime() === today.getTime();
    });
  };

  const getWeekExpenses = () => {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);
    return expenses.filter(exp => {
      const expDate = new Date(exp.date);
      return expDate >= weekAgo && expDate <= now;
    });
  };

  const getMonthExpenses = () => {
    const now = new Date();
    return expenses.filter(exp => {
      const expDate = new Date(exp.date);
      return (
        expDate.getMonth() === now.getMonth() &&
        expDate.getFullYear() === now.getFullYear()
      );
    });
  };

  const getTotalExpenses = (expenseList: Expense[]) => {
    return expenseList.reduce((sum, exp) => sum + exp.amount, 0);
  };

  const getExpensesGroupedByDay = (expenseList: Expense[]) => {
    const grouped = new Map<string, Expense[]>();
    expenseList.forEach(exp => {
      const dateKey = new Date(exp.date).toLocaleDateString('ar-EG', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const existing = grouped.get(dateKey) || [];
      grouped.set(dateKey, [...existing, exp]);
    });
    return grouped;
  };

  return (
    <ExpensesContext.Provider
      value={{
        expenses,
        isLoading,
        addExpense,
        getTodayExpenses,
        getWeekExpenses,
        getMonthExpenses,
        getTotalExpenses,
        getExpensesGroupedByDay,
        categories,
        refetch,
        updateExpense,
        deleteExpense,
      }}
    >
      {children}
    </ExpensesContext.Provider>
  );
};

export const useExpenses = () => {
  const context = useContext(ExpensesContext);
  if (!context) throw new Error('useExpenses must be used within ExpensesProvider');
  return context;
};
