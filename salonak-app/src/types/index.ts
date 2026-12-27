export interface Category {
  _id: string; // Using _id to match backend MongoDB field
  id: string; // Helper for frontend
  name: string;
  nameAr: string;
  icon: string;
  description?: string;
  isActive: boolean;
}

export interface Service {
  id: string;
  name: string;
  nameAr: string;
  price: number;
  icon?: string;
  categoryId?: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
  description?: string;
  costPrice?: number;
  lowStockThreshold: number;
  category?: string;
  barcode?: string;
  isActive?: boolean;
  isLowStock?: boolean;
  createdAt?: Date;
}

export interface Customer {
  id: string;
  phone: string;
  name?: string;
  email?: string;
  dateOfBirth?: Date | string;
  visitCount: number;
  lastVisit?: Date;
  totalSpent: number;
  notes?: string;
  isActive?: boolean;
  createdAt?: Date;
}

export interface InvoiceItem {
  id?: string;
  type: 'service' | 'product';
  name: string;
  price: number;
  quantity: number;
  productId?: string;
  serviceId?: string;
  employeeId?: string;
  employeeName?: string;
  commissionAmount?: number;
}

export interface PaymentBreakdown {
  method: 'cash' | 'instapay' | 'vodafone_cash' | 'bank';
  amount: number;
  accountId?: string;
}

export interface InvoicePayment {
  total: number;
  breakdown: PaymentBreakdown[];
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  items: InvoiceItem[];
  discount: { type: 'percentage' | 'fixed'; value: number } | null;
  customerId?: string;
  customer?: Customer;
  customerName?: string;
  customerPhone?: string;
  subtotal?: number;
  discountAmount?: number;
  total: number;
  payment?: InvoicePayment;
  paymentBreakdown?: PaymentBreakdown[];
  paymentMethod?: 'cash' | 'card' | 'other';
  notes?: string;
  isVoided?: boolean;
  headerMeta?: Array<{key: string; value: string}>;
  createdAt: Date;
}

export interface Expense {
  id: string;
  title: string;
  description?: string;
  category: ExpenseCategory;
  amount: number;
  date: Date;
  notes?: string;
  isRecurring?: boolean;
  isActive?: boolean;
  createdAt?: Date;
}

export type ExpenseCategory = 'rent' | 'tools' | 'electricity' | 'supplies' | 'salary' | 'marketing' | 'maintenance' | 'other';

export interface DashboardStats {
  todaySales: number;
  todayExpenses: number;
  netProfit: number;
  invoiceCount: number;
  customerCount: number;
  lowStockProducts: number;
  topCustomer?: Customer | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'staff';
  lastLogin?: Date;
}

// Export account-related types
export * from './account';
