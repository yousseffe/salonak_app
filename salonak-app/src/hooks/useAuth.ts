import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Types
export interface User {
  _id: string;
  email: string;
  name: string;
  role: 'admin' | 'staff';
  lastLogin?: Date;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
  confirmPassword: string;
}

// Token management for IPC
const TOKEN_KEY = 'salonak_access_token';
const USER_ID_KEY = 'salonak_user_id';

// Query keys
export const authKeys = {
  user: ['auth', 'user'] as const,
};

// Hooks
export const useCurrentUser = () => {
  return useQuery({
    queryKey: authKeys.user,
    queryFn: async () => {
      const userId = localStorage.getItem(USER_ID_KEY);
      if (!userId) return null;
      return await authApi.getCurrentUser(userId);
    },
    enabled: !!localStorage.getItem(TOKEN_KEY),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
  });
};

export const useLogin = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: LoginInput) => {
      return await authApi.login(input);
    },
    onSuccess: (data) => {
      if (data && data.user && data.tokens) {
        localStorage.setItem(TOKEN_KEY, data.tokens.accessToken);
        localStorage.setItem(USER_ID_KEY, data.user._id);
        queryClient.setQueryData(authKeys.user, data.user);
        toast.success('تم تسجيل الدخول بنجاح');
      }
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل تسجيل الدخول');
    },
  });
};

export const useForgotPassword = () => {
  return useMutation({
    mutationFn: async (input: ForgotPasswordInput) => {
      toast.info('هذه الميزة غير متاحة حالياً في وضع سطح المكتب');
      return null;
    },
    onSuccess: () => {
      // Not implemented in IPC mode
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ');
    },
  });
};

export const useResetPassword = () => {
  return useMutation({
    mutationFn: async (input: ResetPasswordInput) => {
      toast.info('هذه الميزة غير متاحة حالياً في وضع سطح المكتب');
      return null;
    },
    onSuccess: () => {
      // Not implemented in IPC mode
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ');
    },
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      try {
        const userId = localStorage.getItem(USER_ID_KEY);
        if (userId) {
          await authApi.logout(userId);
        }
      } catch (error) {
        // Ignore logout errors
      }
    },
    onSettled: () => {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_ID_KEY);
      queryClient.clear();
      window.location.href = '/login';
    },
  });
};

// Auth check hook
export const useAuthCheck = () => {
  const { data: user, isLoading, error } = useCurrentUser();
  
  return {
    user,
    isLoading,
    isAuthenticated: !!user && !error,
    isAdmin: user?.role === 'admin',
  };
};
