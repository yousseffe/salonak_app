import React, { createContext, useContext, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './AuthContext';
import { accountApi } from '@/lib/ipc-api';
import { Account, Transaction, PaymentSplit } from '@/types/account';
import { toast } from 'sonner';

interface AccountsContextType {
  accounts: Account[];
  isLoading: boolean;
  
  // Account Management
  addAccount: (account: Omit<Account, 'id' | 'createdAt'>) => Promise<void>;
  updateAccount: (id: string, updates: Partial<Account> & { adjustmentReason?: string }) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  getAccountById: (id: string) => Account | undefined;
  getActiveAccounts: () => Account[];
  
  // Transaction Management
  getAccountTransactions: (accountId: string, filters: any) => Promise<Transaction[]>;
  
  // Multi-Account Payments
  processMultiPayment: (splits: PaymentSplit[], description: string) => boolean;
  
  // Analytics
  getTotalBalance: () => number;
  getAccountBalance: (accountId: string) => number;
  
  refetch: () => void;
}

const AccountsContext = createContext<AccountsContextType | undefined>(undefined);

export const AccountsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();

  // Fetch accounts from IPC
  const { data: accountsData, isLoading, refetch } = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => {
      const data = await accountApi.getAll();
      // Map backend fields to frontend types if necessary (though they should match now)
      return data.map((acc: any) => ({
        id: acc._id || acc.id,
        name: acc.name,
        type: acc.type,
        balance: Number(acc.balance) || 0, // Changed from currentBalance to balance based on IPC API
        isActive: acc.isActive,
        currency: 'EGP',
        createdAt: new Date(acc.createdAt),
        updatedAt: new Date(acc.updatedAt || acc.createdAt),
      })) as Account[];
    },
    enabled: isAuthenticated,
    staleTime: 10000,
  });

  const accounts = accountsData || [];

  const addAccount = async (account: Omit<Account, 'id' | 'createdAt'>) => {
    try {
      await accountApi.create({
        name: account.name,
        type: account.type,
        balance: account.balance
      });
      toast.success('تم إضافة الحساب بنجاح');
      refetch();
    } catch (error: any) {
      toast.error('فشل إضافة الحساب: ' + error.message);
      throw error;
    }
  };

  const updateAccount = async (id: string, updates: Partial<Account> & { adjustmentReason?: string }) => {
    try {
      await accountApi.update(id, updates);
      toast.success('تم تحديث الحساب بنجاح');
      await refetch();
    } catch (error: any) {
      toast.error('فشل تحديث الحساب: ' + error.message);
      throw error;
    }
  };

  const deleteAccount = async (id: string) => {
    try {
      await accountApi.delete(id);
      toast.success('تم حذف الحساب بنجاح');
      refetch();
    } catch (error: any) {
      toast.error('فشل حذف الحساب: ' + error.message);
      throw error;
    }
  };

  const getAccountById = useCallback((id: string) => {
    return accounts.find(acc => acc.id === id);
  }, [accounts]);

  const getActiveAccounts = useCallback(() => {
    return accounts.filter(acc => acc.isActive);
  }, [accounts]);

  const getAccountTransactions = useCallback(async (accountId: string, filters: any) => {
    try {
      const transactions = await accountApi.getTransactions(accountId, filters);
      return transactions.map(tx => ({
        ...tx,
        date: new Date(tx.date),
        createdAt: new Date(tx.createdAt)
      }));
    } catch (error) {
      console.error('Failed to fetch account transactions:', error);
      throw error;
    }
  }, []);

  const processMultiPayment = useCallback((splits: PaymentSplit[], description: string): boolean => {
    for (const split of splits) {
      const account = accounts.find(acc => acc.id === split.accountId);
      if (!account || !account.isActive) {
        return false;
      }
    }
    return true;
  }, [accounts]);

  const getTotalBalance = useCallback(() => {
    return accounts.reduce((sum, acc) => sum + (acc.isActive ? acc.balance : 0), 0);
  }, [accounts]);

  const getAccountBalance = useCallback((accountId: string) => {
    const account = getAccountById(accountId);
    return account?.balance || 0;
  }, [getAccountById]);

  const value: AccountsContextType = {
    accounts,
    isLoading,
    addAccount,
    updateAccount,
    deleteAccount,
    getAccountById,
    getActiveAccounts,
    getAccountTransactions,
    processMultiPayment,
    getTotalBalance,
    getAccountBalance,
    refetch,
  };

  return (
    <AccountsContext.Provider value={value}>
      {children}
    </AccountsContext.Provider>
  );
};

export const useAccounts = () => {
  const context = useContext(AccountsContext);
  if (!context) {
    throw new Error('useAccounts must be used within AccountsProvider');
  }
  return context;
};
