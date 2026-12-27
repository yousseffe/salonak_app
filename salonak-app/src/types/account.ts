// Account Management Types

export type AccountType = 
  | 'cash'           // نقدي
  | 'instapay'       // إنستاباي
  | 'vodafone_cash'  // فودافون كاش
  | 'bank'           // حساب بنكي
  | 'credit_card'    // بطاقة ائتمان
  | 'wallet'         // محفظة إلكترونية
  | 'other';         // أخرى

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  currency: string;
  icon?: string;
  color?: string;
  isActive: boolean;
  description?: string;
  createdAt: Date;
  updatedAt?: Date;
}

export type TransactionType = 
  | 'income'      // إيراد (من فاتورة)
  | 'expense'     // مصروف
  | 'transfer'    // تحويل بين حسابات
  | 'adjustment'; // تعديل رصيد

export interface Transaction {
  id: string;
  type: TransactionType;
  accountId?: string; // Optional because API might not always return it if context is clear
  amount: number;
  balanceBefore?: number;
  balanceAfter?: number;
  description: string;
  category?: string;
  reference?: {
    type: 'invoice' | 'expense' | 'transfer' | 'account';
    id: string;
  };
  notes?: string;
  createdAt: Date;
  date?: Date;
  invoiceNumber?: string; // Added from backend response
}

export interface PaymentSplit {
  accountId: string;
  amount: number;
  percentage?: number;
}

export interface MultiPayment {
  splits: PaymentSplit[];
  total: number;
  description?: string;
}

export interface AccountSummary {
  totalBalance: number;
  totalAccounts: number;
  activeAccounts: number;
  todayTransactions: number;
  todayIncome: number;
  todayExpenses: number;
}
