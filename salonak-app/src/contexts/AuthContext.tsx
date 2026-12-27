import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Types
export interface User {
  id: string;
  _id?: string; // Compatibility
  email: string;
  name?: string;
  role: 'admin' | 'staff';
  lastLogin?: Date;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  forgotPassword: (email: string) => Promise<{ success: boolean; message?: string; error?: string }>;
  verifyOTP: (email: string, otp: string) => Promise<{ success: boolean; resetToken?: string; message?: string; error?: string }>;
  resetPassword: (resetToken: string, newPassword: string) => Promise<{ success: boolean; message?: string; error?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Token management for IPC (using localStorage)
const TOKEN_KEY = 'salonak_access_token';
const USER_ID_KEY = 'salonak_user_id';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    const checkAuth = async () => {
      // Prioritize localStorage but fallback to Electron store if available
      let token = localStorage.getItem(TOKEN_KEY);
      let userId = localStorage.getItem(USER_ID_KEY);
      
      // Attempt to retrieve from electron-store if renderer storage is empty
      if (!token || !userId) {
        try {
          const electronApi = (window as any).electronAPI;
          if (electronApi?.getStoreValue) {
            token = await electronApi.getStoreValue(TOKEN_KEY) || token;
            userId = await electronApi.getStoreValue(USER_ID_KEY) || userId;
          }
        } catch (e) {
          console.warn('Failed to read from electron store:', e);
        }
      }
      
      if (!token || !userId) {
        setIsLoading(false);
        return;
      }

      try {
        const userData = await authApi.getCurrentUser(userId);
        if (userData) {
          setUser(userData);
          // Re-sync to ensure both storages are aligned
          localStorage.setItem(TOKEN_KEY, token);
          localStorage.setItem(USER_ID_KEY, userId);
        } else {
          // User ID exists in storage but not found in DB (stale session)
          handleClearAuth();
        }
      } catch (error) {
        console.error('Auth verification failed:', error);
        handleClearAuth();
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  const handleClearAuth = async () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_ID_KEY);
    
    try {
      const electronApi = (window as any).electronAPI;
      if (electronApi?.setStoreValue) {
        await electronApi.setStoreValue(TOKEN_KEY, null);
        await electronApi.setStoreValue(USER_ID_KEY, null);
      }
    } catch (e) {}
    
    setUser(null);
  };

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const result = await authApi.login({ email, password });

      if (result && result.user && result.tokens) {
        const id = result.user.id || result.user._id;
        if (!id) throw new Error('User ID missing from response');

        // 1. Update State
        setUser(result.user);

        // 2. Persist to localStorage (for fast refresh)
        localStorage.setItem(TOKEN_KEY, result.tokens.accessToken);
        localStorage.setItem(USER_ID_KEY, id);

        // 3. Persist to Electron Store (for app restarts)
        try {
          const electronApi = (window as any).electronAPI;
          if (electronApi?.setStoreValue) {
            await electronApi.setStoreValue(TOKEN_KEY, result.tokens.accessToken);
            await electronApi.setStoreValue(USER_ID_KEY, id);
          }
        } catch (e) {
          console.error('Failed to sync to electron store:', e);
        }

        toast.success('تم تسجيل الدخول بنجاح');
        return { success: true };
      }

      return { success: false, error: 'خطأ في تسجيل الدخول' };
    } catch (error: any) {
      const message = error.message || 'خطأ في تسجيل الدخول';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      const userId = localStorage.getItem(USER_ID_KEY);
      if (userId) {
        await authApi.logout(userId);
      }
    } catch (error) {
      // Ignore logout errors
    } finally {
      await handleClearAuth();
      window.location.href = '/login';
    }
  };

  const forgotPassword = async (email: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const result = await authApi.forgotPassword(email);
      
      if (result.success) {
        toast.success(result.message || 'تم إرسال رمز التحقق إلى بريدك الإلكتروني');
        return { success: true, message: result.message };
      }

      return { success: false, error: 'حدث خطأ أثناء إرسال رمز التحقق' };
    } catch (error: any) {
      const message = error.message || 'حدث خطأ أثناء إرسال رمز التحقق';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const verifyOTP = async (email: string, otp: string): Promise<{ success: boolean; resetToken?: string; message?: string; error?: string }> => {
    try {
      const result = await authApi.verifyOTP(email, otp);
      
      if (result.success && result.resetToken) {
        toast.success(result.message || 'تم التحقق من الرمز بنجاح');
        return { success: true, resetToken: result.resetToken, message: result.message };
      }

      return { success: false, error: 'رمز التحقق غير صحيح' };
    } catch (error: any) {
      const message = error.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  const resetPassword = async (resetToken: string, newPassword: string): Promise<{ success: boolean; message?: string; error?: string }> => {
    try {
      const result = await authApi.resetPassword(resetToken, newPassword);
      
      if (result.success) {
        toast.success(result.message || 'تم إعادة تعيين كلمة المرور بنجاح');
        return { success: true, message: result.message };
      }

      return { success: false, error: 'فشل في إعادة تعيين كلمة المرور' };
    } catch (error: any) {
      const message = error.message || 'فشل في إعادة تعيين كلمة المرور';
      toast.error(message);
      return { success: false, error: message };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        forgotPassword,
        verifyOTP,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
