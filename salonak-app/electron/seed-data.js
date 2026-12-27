/**
 * Default User Credentials for Seeding
 * You can modify these values before building the application.
 */
export const defaultAdmin = {
  email: 'admin@salonak.com',
  password: 'Salonak@123',
  name: 'مدير صالونك',
  role: 'admin'
};

/**
 * Default Payment Accounts
 * These accounts will be created on first run if no accounts exist
 */
export const defaultAccounts = [
  {
    name: 'الخزينة النقدية',
    type: 'cash',
    balance: 0,
    isActive: true,
    details: {
      description: 'الحساب النقدي الرئيسي'
    }
  },
  {
    name: 'إنستاباي',
    type: 'instapay',
    balance: 0,
    isActive: true,
    details: {
      description: 'حساب إنستاباي للمدفوعات الإلكترونية'
    }
  },
  {
    name: 'فودافون كاش',
    type: 'vodafone_cash',
    balance: 0,
    isActive: true,
    details: {
      description: 'حساب فودافون كاش للمدفوعات'
    }
  },
  {
    name: 'البنك',
    type: 'bank',
    balance: 0,
    isActive: true,
    details: {
      description: 'الحساب البنكي الرئيسي'
    }
  }
];
