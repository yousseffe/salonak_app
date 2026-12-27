import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { employeeApi, EmployeeData } from '@/lib/ipc-api';
import { toast } from 'sonner';

interface EmployeeContextType {
  employees: EmployeeData[];
  isLoading: boolean;
  activeEmployees: EmployeeData[];
  refreshEmployees: () => Promise<void>;
  addEmployee: (data: Partial<EmployeeData>) => Promise<boolean>;
  updateEmployee: (id: string, data: Partial<EmployeeData>) => Promise<boolean>;
  deleteEmployee: (id: string) => Promise<boolean>;
}

const EmployeeContext = createContext<EmployeeContextType | undefined>(undefined);

export const EmployeeProvider = ({ children }: { children: ReactNode }) => {
  const [employees, setEmployees] = useState<EmployeeData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshEmployees = async () => {
    setIsLoading(true);
    try {
      const data = await employeeApi.getAll();
      setEmployees(data);
    } catch (error) {
      console.error(error);
      toast.error('فشل في تحميل بيانات الموظفين');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshEmployees();
  }, []);

  const addEmployee = async (data: Partial<EmployeeData>): Promise<boolean> => {
    try {
      await employeeApi.create(data);
      toast.success('تم إضافة الموظف بنجاح');
      refreshEmployees();
      return true;
    } catch (error: any) {
      toast.error(error.message || 'حدث خطأ أثناء الإضافة');
      return false;
    }
  };

  const updateEmployee = async (id: string, data: Partial<EmployeeData>): Promise<boolean> => {
    try {
      await employeeApi.update(id, data);
      toast.success('تم تعديل بيانات الموظف بنجاح');
      refreshEmployees();
      return true;
    } catch (error: any) {
      toast.error(error.message || 'حدث خطأ أثناء التعديل');
      return false;
    }
  };

  const deleteEmployee = async (id: string): Promise<boolean> => {
    try {
      await employeeApi.delete(id);
      toast.success('تم حذف الموظف بنجاح');
      refreshEmployees();
      return true;
    } catch (error: any) {
      toast.error(error.message || 'حدث خطأ أثناء الحذف');
      return false;
    }
  };

  return (
    <EmployeeContext.Provider
      value={{
        employees,
        isLoading,
        activeEmployees: employees.filter((e) => e.isActive),
        refreshEmployees,
        addEmployee,
        updateEmployee,
        deleteEmployee,
      }}
    >
      {children}
    </EmployeeContext.Provider>
  );
};

export const useEmployees = () => {
  const context = useContext(EmployeeContext);
  if (!context) throw new Error('useEmployees must be used within EmployeeProvider');
  return context;
};
