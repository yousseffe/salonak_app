import { AccountType } from '@/types/account';

// Account type configurations with colors, icons, and labels
export const accountTypeConfig: Record<AccountType, {
  label: string;
  labelAr: string;
  icon: string;
  color: string;
  bgColor: string;
  description: string;
}> = {
  cash: {
    label: 'Cash',
    labelAr: 'نقدي',
    icon: '💵',
    color: '#10b981',
    bgColor: 'bg-emerald-50',
    description: 'النقدية في الصندوق'
  },
  instapay: {
    label: 'InstaPay',
    labelAr: 'إنستاباي',
    icon: '⚡',
    color: '#8b5cf6',
    bgColor: 'bg-violet-50',
    description: 'حساب إنستاباي'
  },
  vodafone_cash: {
    label: 'Vodafone Cash',
    labelAr: 'فودافون كاش',
    icon: '📱',
    color: '#ef4444',
    bgColor: 'bg-red-50',
    description: 'محفظة فودافون كاش'
  },
  bank: {
    label: 'Bank Account',
    labelAr: 'حساب بنكي',
    icon: '🏦',
    color: '#3b82f6',
    bgColor: 'bg-blue-50',
    description: 'حساب بنكي'
  },
  credit_card: {
    label: 'Credit Card',
    labelAr: 'بطاقة ائتمان',
    icon: '💳',
    color: '#f59e0b',
    bgColor: 'bg-amber-50',
    description: 'بطاقة ائتمانية'
  },
  wallet: {
    label: 'E-Wallet',
    labelAr: 'محفظة إلكترونية',
    icon: '👛',
    color: '#ec4899',
    bgColor: 'bg-pink-50',
    description: 'محفظة إلكترونية أخرى'
  },
  other: {
    label: 'Other',
    labelAr: 'أخرى',
    icon: '💼',
    color: '#6b7280',
    bgColor: 'bg-gray-50',
    description: 'طريقة دفع أخرى'
  }
};

export const defaultAccounts: Omit<Account, 'id' | 'createdAt'>[] = [
  {
    name: 'الصندوق الرئيسي',
    type: 'cash',
    balance: 0,
    currency: 'EGP',
    icon: accountTypeConfig.cash.icon,
    color: accountTypeConfig.cash.color,
    isActive: true,
    description: 'النقدية الرئيسية'
  },
  {
    name: 'حساب إنستاباي',
    type: 'instapay',
    balance: 0,
    currency: 'EGP',
    icon: accountTypeConfig.instapay.icon,
    color: accountTypeConfig.instapay.color,
    isActive: true,
    description: 'للمدفوعات الإلكترونية'
  },
  {
    name: 'فودافون كاش',
    type: 'vodafone_cash',
    balance: 0,
    currency: 'EGP',
    icon: accountTypeConfig.vodafone_cash.icon,
    color: accountTypeConfig.vodafone_cash.color,
    isActive: true,
    description: 'محفظة فودافون'
  }
];

import type { Account } from '@/types/account';
