/**
 * ============================================
 * PROFESSIONAL IPC API ADAPTER
 * ============================================
 *
 * Unified API layer for Electron IPC communication
 * - Zero-configuration design
 * - Type-safe request/response handling
 * - Automatic error management
 * - Direct frontend hook integration
 *
 * Architecture:
 * 1. Validates all inputs match frontend expectations
 * 2. Routes through IPC bridge
 * 3. Handles errors gracefully
 * 4. Returns typed responses for frontend consumption
 */

import { Invoice } from "@/types";

// ============================================
// TYPE DEFINITIONS
// ============================================

/** Core API Response Structure */
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
  error?: {
    message: string;
    code: number;
  };
}

/** Pagination Metadata */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** ========== AUTH TYPES ========== */

export interface User {
  id: string;
  _id?: string; // Compatibility
  email: string;
  name: string;
  role: "admin" | "staff";
  lastLogin?: Date;
  createdAt?: Date;
  // password is never returned
}

export interface LoginResponse {
  user: User;
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface ForgotPasswordResponse {
  success: boolean;
  message: string;
}

export interface VerifyOTPResponse {
  success: boolean;
  resetToken: string;
  message: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message: string;
}

/** ========== CUSTOMER TYPES ========== */

export interface CustomerData {
  _id: string;
  phone: string;
  name?: string;
  email?: string;
  dateOfBirth?: Date | string;
  visitCount: number;
  totalSpent: number;
  lastVisit?: Date;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
}

export interface CustomerListResponse {
  data: CustomerData[];
  meta: PaginationMeta;
}

/** ========== INVOICE TYPES ========== */

export interface InvoiceItemData {
  type: "service" | "product";
  name: string;
  price: number;
  quantity: number;
  productId?: string;
  employeeId?: string;
  employeeName?: string;
}

export interface PaymentBreakdown {
  method: string;
  amount: number;
  accountId?: string;
}

export interface InvoiceData {
  id: string; // Sequelize uses 'id', not '_id'
  invoiceNumber: string;
  items: InvoiceItemData[];
  discount?: {
    type: "percentage" | "fixed";
    value: number;
  } | null;
  customerId?: string;
  customer?: CustomerData; // Added for getById response
  customerName?: string;
  customerPhone?: string;
  subtotal: number;
  discountAmount: number;
  total: number;
  paymentMethod?: "cash" | "card" | "other";
  paymentBreakdown?: PaymentBreakdown[]; // Backend field
  payment?: {
    // Frontend compatibility
    total: number;
    breakdown: PaymentBreakdown[];
  };
  notes?: string;
  isVoided: boolean;
  headerMeta?: { key: string; value: string }[];
  createdAt: Date;
  isDraft?: boolean;
}

export interface InvoiceListResponse {
  data: InvoiceData[];
  meta: PaginationMeta;
}

export interface InvoiceSummary {
  totalSales: number;
  totalInvoices: number;
  averageInvoiceValue: number;
  totalDiscount: number;
  paymentBreakdown: {
    cash: number;
    card: number;
    other: number;
  };
}

/** ========== PRODUCT TYPES ========== */

export interface ProductData {
  id: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
}

export interface ProductListResponse {
  data: ProductData[];
  meta: PaginationMeta;
}

/** ========== EXPENSE TYPES ========== */

export interface ExpenseData {
  _id: string;
  description: string;
  amount: number;
  category: string;
  date: Date;
  notes?: string;
  createdAt: Date;
}

export interface ExpenseListResponse {
  data: ExpenseData[];
  meta: PaginationMeta;
}

export interface ExpenseSummary {
  totalExpenses: number;
  expenseCount: number;
  averageExpense: number;
  byCategory: {
    [key: string]: number;
  };
}

/** ========== DASHBOARD TYPES ========== */

export interface DashboardStats {
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  invoiceCount: number;
  customerCount: number;
  productCount: number;
  topCustomers: CustomerData[];
  topProducts: ProductData[];
  recentInvoices: InvoiceData[];
  detailedStats: {
    products: { revenue: number; cost: number; commission: number; profit: number; count: number };
    services: { revenue: number; cost: number; commission: number; profit: number; count: number };
  };
  todayServiceDetails: {
    invoiceId: string;
    invoiceNumber: string;
    customerName: string;
    serviceName: string;
    price: number;
    employeeName: string;
    commission: number;
    time: string | Date;
  }[];
  todayProductDetails: {
    invoiceId: string;
    invoiceNumber: string;
    customerName: string;
    productName: string;
    quantity: number;
    price: number;
    cost: number;
    profit: number;
    employeeName: string;
    commission: number;
    time: string | Date;
  }[];
}

/** ========== SERVICE TYPES ========== */

export interface ServiceData {
  id: string;
  name: string;
  nameAr: string;
  price: number;
  category: string;
  icon: string;
  categoryId?: string;
  duration?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** ========== CATEGORY TYPES ========== */

export interface CategoryData {
  _id: string;
  name: string;
  nameAr: string;
  icon: string;
  description?: string;
  isActive: boolean;
}

/** ========== ACCOUNT TYPES ========== */

export interface AccountData {
  _id: string;
  name: string;
  type: "cash" | "instapay" | "vodafone_cash" | "bank";
  balance: number;
  isActive: boolean;
  createdAt: Date;
}

/** ========== EMPLOYEE TYPES ========== */

export interface EmployeeData {
  id: string;
  _id?: string;
  name: string;
  phone?: string;
  mobile?: string;
  position?: string;
  baseSalary?: number;
  fixedSalary?: number;
  commissionRate?: number;
  shiftStart?: string;
  shiftEnd?: string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt?: Date | string;
  
  // Legacy & Compatibility Fields
  type?: 'salary' | 'commission' | 'both';
  commissionType?: 'percentage' | 'fixed';
  commissionValue?: number;

  // New Commission System Fields
  salaryType?: 'salary_only' | 'commission_only' | 'salary_plus_commission';
  defaultCommissionType?: 'percentage' | 'fixed';
  defaultCommissionValue?: number;
  commissionPeriod?: 'daily' | 'monthly';
  salaryPeriod?: 'daily' | 'weekly' | 'monthly';
  salaryThreshold?: number;
  commissionOnExcess?: number;
  defaultProductCommission?: number;
  deductionFullDayValue?: number;
  deductionHalfDayValue?: number;
}

/** ========== ATTENDANCE TYPES ========== */

export interface AttendanceData {
  id: string;
  employeeId: string;
  date: string;
  checkInTime: Date | string | null;
  checkOutTime: Date | string | null;
  lateMinutes: number;
  earlyDepartureMinutes?: number;
  overtimeMinutes: number;
  status: 'present' | 'late' | 'absent' | 'half-day' | 'holiday_work';
  isPeakDay: boolean;
  graceMinutesUsed: number;
  notes?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface SettingsData {
  dailyClosingHour?: number;
  dailyClosingMinute?: number;
  birthdayReminderDays?: number;
}

export interface AttendanceRules {
  monthlyGraceMinutes: number;
  dailyMaxLateMinutes: number;
  officialCheckInTime: string;
  overtimeStartTime: string;
  peakDays: number[];
  commitmentBonus: number;
  peakDaysBonus: number;
  overtimeMultiplier: number;
  holidayOvertimeMultiplier: number;
  lateDeductionMultiplier: number;
  absentPeakDayPenalty: number;
  workingHoursPerDay: number;
  minCheckoutGapMinutes?: number;
  maxShiftHours?: number;
  earlyDepartureGraceMinutes?: number;
  earlyDepartureDeductionMultiplier?: number;
  earlyDepartureFullDayPenaltyThresholdMinutes?: number;
  earlyDepartureSeverePenaltyThresholdMinutes?: number;
  earlyDepartureSeverePenaltyDays?: number;
  halfDayWorkThresholdHours?: number;
}

export interface AttendanceRuleData {
  id: string;
  key: string;
  value: any;
  defaultValue?: any;
  description?: string;
  effectiveFrom?: Date | string;
  createdBy?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface MonthlyGraceBalance {
  id: string;
  employeeId: string;
  month: string;
  totalMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface DeductionData {
  id: string;
  employeeId: string;
  attendanceId?: string;
  date: string;
  amount: number;
  reason: string;
  type: 'late' | 'absent' | 'peak-absent' | 'half-day' | 'other' | 'withdrawal';
  lateMinutes?: number;
  ruleApplied?: {
    tier: string;
    originalMinutes: number;
    effectiveMinutes: number;
    explanation: string;
    isPeakDay?: boolean;
    isFullDayDeduction?: boolean;
    isHalfDayDeduction?: boolean;
  } | string;
  isAutoCalculated: boolean;
  createdBy?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface IncentiveData {
  id: string;
  employeeId: string;
  month: string;
  type: 'commitment' | 'peak-days' | 'overtime' | 'holiday-overtime' | 'other';
  amount: number;
  description?: string;
  isAutoCalculated: boolean;
  createdBy?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface AcknowledgmentData {
  id: string;
  employeeId: string;
  acknowledgedAt: Date | string;
  signature?: string;
  ipAddress?: string;
  createdAt?: Date | string;
}

/** ========== ATTENDANCE REPORT TYPES ========== */

export interface EmployeeAttendanceReport {
  employee: EmployeeData;
  month: string;
  graceBalance: MonthlyGraceBalance | null;
  attendance: {
    summary: {
      totalDays: number;
      presentDays: number;
      lateDays: number;
      absentDays: number;
      halfDays: number;
      peakDaysWorked: number;
      totalLateMinutes: number;
      totalOvertimeMinutes: number;
      totalGraceUsed: number;
    };
    records: AttendanceData[];
  };
  deductions: {
    summary: {
      totalAmount: number;
      byType: Record<string, { count: number; amount: number }>;
    };
    records: DeductionData[];
  };
  incentives: {
    summary: {
      totalAmount: number;
      byType: Record<string, { amount: number; count: number }>;
    };
    records: IncentiveData[];
  };
  salary: {
    base: number;
    commission: number;
    serviceExecutions: any[]; // Or define ServiceExecutionData
  };
  netAmount: number;
}

export interface MonthlyCommitmentReport {
  month: string;
  employees: Array<{
    employee: EmployeeData;
    attendance: {
      totalDays: number;
      presentDays: number;
      lateDays: number;
      absentDays: number;
      totalLateMinutes: number;
    };
    deductions: {
      totalAmount: number;
    };
    incentives: {
      totalAmount: number;
    };
    commitmentEligibility: {
      eligible: boolean;
    };
    peakDaysEligibility: {
      eligible: boolean;
    };
    netAmount: number;
  }>;
  totals: {
    totalEmployees: number;
    totalDeductions: number;
    totalIncentives: number;
    netAmount: number;
    commitmentBonusCount: number;
    peakDaysBonusCount: number;
  };
}

export interface PeakDaysReport {
  month: string;
  totalPeakDays: number;
  peakDates: string[];
  bonusAmount: number;
  eligibleCount: number;
  totalEmployees: number;
  totalBonusAmount: number;
  byEmployee: Array<{
    employee: EmployeeData;
    eligible: boolean;
    attended: number;
    onTime: number;
    late: number;
    absent: number;
    violations: Array<{
      date: string;
      type: string;
      minutes?: number;
    }>;
  }>;
}


// ============================================
// IPC BRIDGE & ERROR HANDLING
// ============================================

/** Safely detect Electron environment */
const isElectronEnvironment = (): boolean => {
  if (typeof window === "undefined") return false;
  return !!(window as any).electronAPI || navigator.userAgent.toLowerCase().includes("electron");
};

/** Get the IPC API safely */
const getElectronAPI = () => {
  if (typeof window === "undefined") return null;
  return (window as any).electronAPI || null;
};

/**
 * Core IPC invocation wrapper
 * Handles all error scenarios and normalizes responses
 */
const invokeIPC = async <T = any>(channel: string, ...args: any[]): Promise<T> => {
  const electronAPI = getElectronAPI();

  if (!electronAPI?.api?.invoke) {
    console.warn(`⚠️  IPC not available for: ${channel}. Running in browser/dev mode.`);
    throw new Error(`IPC channel not available: ${channel}`);
  }

  try {
    const auditMeta = (() => {
      try {
        return {
          __auditMeta: true,
          actorId: localStorage.getItem("salonak_user_id") || undefined,
          at: new Date().toISOString(),
        };
      } catch {
        return { __auditMeta: true, at: new Date().toISOString() };
      }
    })();

    const result = await electronAPI.api.invoke(channel, ...args, auditMeta);

    // Validate response structure
    if (!result || typeof result !== "object") {
      throw new Error(`Invalid response from IPC channel: ${channel}`);
    }

    // Handle API error responses
    if ("success" in result && !result.success) {
      const errorMessage = result.error?.message || result.message || "An error occurred";
      throw Object.assign(new Error(errorMessage), { code: result.error?.code });
    }

    // For list responses with pagination metadata, return both data and meta
    if (result.meta) {
      return { data: result.data, meta: result.meta } as T;
    }

    // For single item responses, return just the data
    return result.data !== undefined ? result.data : result;
  } catch (error: any) {
    console.error(`❌ IPC Error [${channel}]:`, error);
    const rawMessage = typeof error?.message === "string" ? error.message.trim() : "";
    const cleanMessage = rawMessage
      .replace(/^Error invoking remote method '[^']+':\s*/, "")
      .replace(/^(?:Error|FingerprintError):\s*/, "")
      .trim();
    const message = cleanMessage && cleanMessage !== "[object Object]"
      ? cleanMessage
      : "تعذر تنفيذ العملية. تحقق من اتصال جهاز البصمة ثم حاول مرة أخرى.";
    throw new Error(message);
  }
};

/**
 * Fetch every page from a paginated IPC list endpoint.
 *
 * IPC deliberately caps a single page at 100 records. Reports and shared
 * contexts need the complete result set, so they page through the filtered
 * query instead of silently calculating totals from the first 100 records.
 */
const invokeAllPages = async <T>(
  channel: string,
  query: Record<string, any> = {},
): Promise<{ data: T[]; meta: PaginationMeta }> => {
  const pageSize = 100;
  const firstPage = await invokeIPC<{ data: T[]; meta: PaginationMeta }>(
    channel,
    { ...query, page: 1, limit: pageSize },
  );

  const totalPages = Math.max(1, firstPage.meta?.totalPages || 1);
  if (totalPages === 1) {
    return firstPage;
  }

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      invokeIPC<{ data: T[]; meta: PaginationMeta }>(
        channel,
        { ...query, page: index + 2, limit: pageSize },
      ),
    ),
  );

  const data = [
    ...(firstPage.data || []),
    ...remainingPages.flatMap(page => page.data || []),
  ];

  return {
    data,
    meta: {
      page: 1,
      limit: pageSize,
      total: firstPage.meta?.total ?? data.length,
      totalPages,
    },
  };
};

// ============================================
// API MODULES
// ============================================

/**
 * ========== AUTH API ==========
 * Handles: login, logout, user management, password reset
 */
export const authApi = {
  login: (credentials: { email: string; password: string }) => invokeIPC<LoginResponse>("auth:login", credentials),

  register: (data: { email: string; password: string; name: string }) => invokeIPC<User>("auth:register", data),

  getCurrentUser: (userId: string) => invokeIPC<User>("auth:getCurrentUser", userId),

  logout: (userId: string) => invokeIPC<void>("auth:logout", userId),

  forgotPassword: (email: string) => invokeIPC<ForgotPasswordResponse>("auth:forgotPassword", email),

  verifyOTP: (email: string, otp: string) => invokeIPC<VerifyOTPResponse>("auth:verifyOTP", email, otp),

  resetPassword: (resetToken: string, password: string) =>
    invokeIPC<ResetPasswordResponse>("auth:resetPassword", resetToken, password),

  getAllUsers: () => invokeIPC<User[]>("auth:getAllUsers"),

  updateUser: (id: string, data: Partial<User> & { password?: string }) => 
    invokeIPC<User>("auth:updateUser", id, data),

  deleteUser: (id: string) => invokeIPC<void>("auth:deleteUser", id),
};

/**
 * ========== CUSTOMER API ==========
 * Handles: CRUD operations, phone lookup, top customers
 *
 * Frontend Integration:
 * - useCustomers() → getAll()
 * - useCustomer(id) → getById()
 * - useCustomerByPhone(phone) → getByPhone()
 * - useTopCustomers(limit) → getTop()
 * - useCreateCustomer() → create()
 * - useUpdateCustomer() → update()
 * - useDeleteCustomer() → delete()
 */
export const customerApi = {
  getAll: (query?: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    isActive?: boolean;
  }) => invokeIPC<CustomerListResponse>("customers:getAll", query),

  getById: (id: string) => invokeIPC<CustomerData>("customers:getById", id),

  getByPhone: (phone: string) => invokeIPC<CustomerData>("customers:getByPhone", phone),

  getTop: (limit = 10) => invokeIPC<CustomerData[]>("customers:getTop", limit),

  getUpcomingBirthdays: (daysAhead = 7) => invokeIPC<CustomerData[]>("customers:getUpcomingBirthdays", daysAhead),

  create: (data: Partial<CustomerData>) =>
    invokeIPC<CustomerData>("customers:create", data),

  update: (id: string, data: Partial<CustomerData>) =>
    invokeIPC<CustomerData>("customers:update", id, data),

  delete: (id: string) => invokeIPC<void>("customers:delete", id),
};

/**
 * ========== INVOICE API ==========
 * Handles: invoice CRUD, totals, daily/summary reports
 *
 * Frontend Integration:
 * - useInvoices(query) → getAll()
 * - useInvoiceDetail(id) → getById()
 * - useTodayInvoices() → getToday()
 * - useSalesSummary(startDate, endDate) → getSummary()
 * - useCreateInvoice() → create()
 * - useVoidInvoice() → void()
 * - Custom: printThermalReceipt() → getById()
 */
export const invoiceApi = {
  getAll: (query?: {
    page?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
    customerId?: string;
    paymentMethod?: string;
    minTotal?: number;
    maxTotal?: number;
    isDraft?: boolean;
  }) => invokeIPC<InvoiceListResponse>("invoices:getAll", query),

  getAllPages: (query?: {
    startDate?: string;
    endDate?: string;
    customerId?: string;
    paymentMethod?: string;
    minTotal?: number;
    maxTotal?: number;
    isDraft?: boolean;
  }) => invokeAllPages<InvoiceData>("invoices:getAll", query || {}),

  getById: (id: string) => invokeIPC<InvoiceData>("invoices:getById", id),

  getToday: () => invokeIPC<InvoiceListResponse>("invoices:getToday"),

  getSummary: (query?: { startDate?: string; endDate?: string }) => invokeIPC<InvoiceSummary>("invoices:getSummary", query),

  create: (data: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    customerDateOfBirth?: Date;
    items: InvoiceItemData[];
    discount?: { type: "percentage" | "fixed"; value: number };
    payment?: {
      total: number;
      breakdown: { method: string; amount: number; accountId?: string }[];
    };
    notes?: string;
    isDraft?: boolean;
  }) => invokeIPC<InvoiceData>("invoices:create", data),

  update: (id: string, data: Partial<InvoiceData> & { isDraft?: boolean }) => invokeIPC<InvoiceData>("invoices:update", id, data),

  void: (id: string) => invokeIPC<InvoiceData>("invoices:void", id),

  updateDate: (id: string, date: Date) => invokeIPC<InvoiceData>("invoices:updateDate", id, date),
  
  updateNumber: (id: string, number: string) => invokeIPC<InvoiceData>("invoices:updateNumber", id, number),

  updateHeaderMeta: (id: string, meta: { key: string; value: string }[]) => invokeIPC<InvoiceData>("invoices:updateHeaderMeta", id, meta),

  getThermalHtml: (id: string) => invokeIPC<{ html: string }>("invoices:getThermalHtml", id),

  delete: (id: string) => invokeIPC<void>("invoices:delete", id),
};

/**
 * ========== PRODUCT API ==========
 * Handles: product inventory management
 *
 * Frontend Integration:
 * - useProducts(query) → getAll()
 * - useProduct(id) → getById()
 * - useCreateProduct() → create()
 * - useUpdateProduct() → update()
 * - useDeleteProduct() → delete()
 */
export const productApi = {
  getAll: (query?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    inStock?: boolean;
  }) => invokeIPC<ProductListResponse>("products:getAll", query),

  getById: (id: string) => invokeIPC<ProductData>("products:getById", id),

  create: (data: { name: string; price: number; stock: number; category?: string; description?: string; lowStockThreshold?: number }) =>
    invokeIPC<ProductData>("products:create", data),

  update: (
    id: string,
    data: Partial<{
      name: string;
      price: number;
      stock: number;
      category: string;
      description: string;
      lowStockThreshold: number;
    }>,
  ) => invokeIPC<ProductData>("products:update", id, data),

  delete: (id: string) => invokeIPC<void>("products:delete", id),
};

/**
 * ========== EXPENSE API ==========
 * Handles: expense tracking and categorization
 *
 * Frontend Integration:
 * - useExpenses(query) → getAll()
 * - useExpense(id) → getById()
 * - useExpenseSummary(startDate, endDate) → getSummary()
 * - useCreateExpense() → create()
 * - useUpdateExpense() → update()
 * - useDeleteExpense() → delete()
 */
/** Ask before letting an expense take an account below zero. */
const confirmOverdraft = async <T,>(send: (extra: { allowOverdraft?: boolean }) => Promise<T>): Promise<T> => {
  try {
    return await send({});
  } catch (error) {
    const { code, message } = error as Error & { code?: unknown };
    if (code !== "INSUFFICIENT_BALANCE" || !window.confirm(`${message}\n\nتسجل المصروف برضه؟`)) throw error;
    return send({ allowOverdraft: true });
  }
};

export const expenseApi = {
  getAll: (query?: {
    page?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
    category?: string;
    minAmount?: number;
    maxAmount?: number;
  }) => invokeIPC<ExpenseListResponse>("expenses:getAll", query),

  getAllPages: (query?: {
    startDate?: string;
    endDate?: string;
    category?: string;
    minAmount?: number;
    maxAmount?: number;
  }) => invokeAllPages<ExpenseData>("expenses:getAll", query || {}),

  getById: (id: string) => invokeIPC<ExpenseData>("expenses:getById", id),

  getSummary: (query?: { startDate?: string; endDate?: string }) => invokeIPC<ExpenseSummary>("expenses:getSummary", query),

  create: (data: { description: string; amount: number; category: string; date?: Date; notes?: string; accountId?: string }) =>
    confirmOverdraft((extra) => invokeIPC<ExpenseData>("expenses:create", { ...data, ...extra })),

  update: (
    id: string,
    data: Partial<{
      description: string;
      amount: number;
      category: string;
      date: Date;
      notes: string;
    }>,
  ) => confirmOverdraft((extra) => invokeIPC<ExpenseData>("expenses:update", id, { ...data, ...extra })),

  delete: (id: string) => invokeIPC<void>("expenses:delete", id),
};

/**
 * ========== DASHBOARD API ==========
 * Handles: consolidated dashboard statistics
 *
 * Frontend Integration:
 * - useDashboardStats() → getStats()
 */
export const dashboardApi = {
  getStats: () => invokeIPC<DashboardStats>("dashboard:getStats"),
};

/**
 * ========== SERVICE API ==========
 * Handles: salon/barber services management
 *
 * Frontend Integration:
 * - useServices() → getAll()
 * - useServices().createService → create()
 * - useServices().updateService → update()
 * - useServices().deleteService → delete()
 */
export const servicesApi = {
  getAll: (query?: { category?: string }) => invokeIPC<ServiceData[]>("services:getAll", query),

  getById: (id: string) => invokeIPC<ServiceData>("services:getById", id),

  create: (data: Partial<ServiceData>) => invokeIPC<ServiceData>("services:create", data),

  update: (id: string, data: Partial<ServiceData>) => invokeIPC<ServiceData>("services:update", id, data),

  delete: (id: string) => invokeIPC<void>("services:delete", id),
};

/**
 * ========== CATEGORY API ==========
 * Handles: service/product category management
 *
 * Frontend Integration:
 * - useCategories() → getAll()
 * - useCategories().createCategory → create()
 * - useCategories().updateCategory → update()
 * - useCategories().deleteCategory → delete()
 */
export const categoryApi = {
  getAll: () => invokeIPC<CategoryData[]>("categories:getAll"),

  getById: (id: string) => invokeIPC<CategoryData>("categories:getById", id),

  create: (data: Partial<CategoryData>) => invokeIPC<CategoryData>("categories:create", data),

  update: (id: string, data: Partial<CategoryData>) => invokeIPC<CategoryData>("categories:update", id, data),

  delete: (id: string) => invokeIPC<void>("categories:delete", id),
};

/**
 * ========== ACCOUNT API ==========
 * Handles: payment account management
 *
 * Frontend Integration:
 * - useAccounts() → getAll()
 * - Custom mutations for CRUD
 */
export const accountApi = {
  getAll: () => invokeIPC<AccountData[]>("accounts:getAll"),

  getById: (id: string) => invokeIPC<AccountData>("accounts:getById", id),

  create: (data: { name: string; type: string; balance?: number }) =>
    invokeIPC<AccountData>("accounts:create", data),

  update: (
    id: string,
    data: Partial<{
      name: string;
      type: string;
      balance: number;
      isActive: boolean;
      adjustmentReason: string;
    }>,
  ) => invokeIPC<AccountData>("accounts:update", id, data),

  delete: (id: string) => invokeIPC<void>("accounts:delete", id),

  getTransactions: (accountId: string, filters?: any) => invokeIPC<TransactionData[]>("accounts:getTransactions", accountId, filters),
};



/** ========== EMPLOYEE API ========== */
export const employeeApi = {
  getAll: () => invokeIPC<EmployeeData[]>('employees:getAll'),
  getById: (id: string) => invokeIPC<EmployeeData>('employees:getById', id),
  create: (data: Partial<EmployeeData>) => invokeIPC<EmployeeData>('employees:create', data),
  update: (id: string, data: Partial<EmployeeData>) => invokeIPC<EmployeeData>('employees:update', { id, data }),
  delete: (id: string) => invokeIPC<void>('employees:delete', id),
  getPerformance: (params: { employeeId: string, startDate?: string, endDate?: string }) => 
    invokeIPC<{ overview: any, executions: any[] }>('employees:getPerformance', params),
};

export interface TransactionData {
  id: string;
  type: "income" | "expense" | "transfer" | "adjustment";
  accountId: string;
  amount: number;
  balanceBefore?: number;
  balanceAfter?: number;
  description: string;
  date: Date;
  createdAt: Date;
  invoiceNumber?: string;
  reference?: {
    type: "invoice" | "expense" | "transfer" | "account";
    id: string;
  };
}

/** ========== SETTINGS TYPES ========== */

export interface SettingsData {
  id: number;
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  logoPath: string | null;
  defaultPrinter: string | null;
  receiptFooter: string;
  autoPrint: boolean;
  smtpEmail: string | null;
  smtpPassword: string | null; // Careful with this in frontend
  smtpHost: string;
  smtpPort: number;
  taxRate: number;
  enableTax: boolean;
}

/**
 * ========== SETTINGS API ==========
 * Handles: application configuration
 */
export const settingsApi = {
  get: () => invokeIPC<SettingsData>("settings:get"),
  
  update: (data: Partial<SettingsData>) => invokeIPC<SettingsData>("settings:update", data),
  
  uploadLogo: () => invokeIPC<SettingsData>("settings:upload-logo"),
  
  getPrinters: () => invokeIPC<{ name: string; isDefault: boolean }[]>("get-printers"), // Reusing existing handler
};

/** ========== FINGERPRINT TYPES & API ========== */

export interface FingerprintDeviceData {
  id: string;
  name: string;
  ipAddress: string;
  port: number;
  enabled: boolean;
  pollIntervalSeconds: number;
  duplicateWindowSeconds: number;
  serialNumber?: string | null;
  deviceName?: string | null;
  firmware?: string | null;
  syncFrom?: Date | string | null;
  lastConnectedAt?: Date | string | null;
  lastSyncAt?: Date | string | null;
  lastClockDriftSeconds?: number | null;
  status: 'not_configured' | 'disabled' | 'ready' | 'online' | 'offline' | 'clock_error';
  lastError?: string | null;
}

export interface FingerprintProbeResult {
  serialNumber: string;
  deviceName: string;
  firmware: string;
  platform: string;
  transport: string;
  deviceTime: string;
  driftSeconds: number;
  clockHealthy: boolean;
  userCount: number;
  logCount: number;
}

export interface FingerprintDeviceUser {
  uid: number | null;
  deviceUserId: string;
  name: string;
  role: number;
}

export interface FingerprintMappingData {
  id: string;
  deviceId: string;
  deviceUserId: string;
  employeeId: string;
  employeeName?: string | null;
  isActive: boolean;
}

export interface FingerprintEventData {
  id: string;
  deviceUserId: string;
  deviceTimestamp: Date | string;
  status: 'pending' | 'processing' | 'processed' | 'unmapped' | 'ignored' | 'failed';
  action?: 'check_in' | 'check_out' | 'ignored' | null;
  employeeId?: string | null;
  attendanceId?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export interface FingerprintStatusData {
  device: FingerprintDeviceData | null;
  counts: { processed: number; unmapped: number; failed: number; ignored: number };
  mappings: FingerprintMappingData[];
  recentEvents: FingerprintEventData[];
  syncing: boolean;
}

export interface FingerprintConfigInput {
  name: string;
  ipAddress: string;
  port: number;
  enabled: boolean;
  pollIntervalSeconds: number;
  duplicateWindowSeconds: number;
  startFromNow?: boolean;
  replaceDevice?: boolean;
}

export const fingerprintApi = {
  getStatus: () => invokeIPC<FingerprintStatusData>('fingerprint:getStatus'),
  testConnection: (config: FingerprintConfigInput) =>
    invokeIPC<FingerprintProbeResult>('fingerprint:testConnection', config),
  configure: (config: FingerprintConfigInput) =>
    invokeIPC<{ device: FingerprintDeviceData; probe: FingerprintProbeResult }>('fingerprint:configure', config),
  syncClock: () => invokeIPC<{ driftSeconds: number }>('fingerprint:syncClock'),
  getDeviceUsers: () => invokeIPC<FingerprintDeviceUser[]>('fingerprint:getDeviceUsers'),
  saveMappings: (mappings: Array<{ deviceUserId: string; employeeId: string }>) =>
    invokeIPC<FingerprintMappingData[]>('fingerprint:saveMappings', mappings),
  syncNow: () => invokeIPC<{
    downloaded: number;
    created: number;
    processed: number;
    unmapped: number;
    ignored: number;
    failed: number;
  }>('fingerprint:syncNow'),
};

/**
 * ========== BACKUP API ==========
 * Handles: database backup and restore
 */
export const backupApi = {
  create: () => invokeIPC<{ success: boolean; path: string }>("backup:create"),
  
  restore: () => invokeIPC<{ success: boolean }>("backup:restore"),
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

export const utilsApi = {
  isDev: () => getElectronAPI()?.isDev?.() ?? false,
  getAppVersion: () => getElectronAPI()?.getAppVersion?.() ?? "1.0.0",
  isElectronMode: () => isElectronEnvironment(),
};

// ============================================
// ATTENDANCE MODULE APIS
// ============================================

export interface CheckInResult {
  attendance: AttendanceData;
  lateMinutes: number;
  graceMinutesUsed: number;
  graceBalance: MonthlyGraceBalance;
  deduction: DeductionData | null;
  isPeakDay: boolean;
}

export interface CheckOutResult {
  attendance: AttendanceData;
  overtimeMinutes: number;
  earlyDepartureMinutes?: number;
  status?: string;
  deduction?: any;
}

export interface AttendanceMonthlySummary {
  month: string;
  totalDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  halfDays: number;
  peakDaysWorked: number;
  totalLateMinutes: number;
  totalOvertimeMinutes: number;
  graceBalance: MonthlyGraceBalance;
}

export interface GraceBalanceData extends MonthlyGraceBalance {}

export interface DeductionSummary {
  month: string;
  totalAmount: number;
  totalLateMinutes: number;
  byType: {
    late: { count: number; amount: number };
    absent: { count: number; amount: number };
    'peak-absent': { count: number; amount: number };
    'half-day': { count: number; amount: number };
    other: { count: number; amount: number };
    withdrawal?: { count: number; amount: number };
  };
  deductions: DeductionData[];
}

export interface IncentiveSummary {
  month: string;
  totalAmount: number;
  byType: {
    commitment: { amount: number; received: boolean };
    'peak-days': { amount: number; received: boolean };
    overtime: { amount: number; minutes: number };
    'holiday-overtime': { amount: number; minutes: number };
    other: { amount: number };
  };
  incentives: IncentiveData[];
}

export interface IncentiveCalculation {
  month: string;
  employeeId: string;
  incentives: Array<{
    type: string;
    amount: number;
    description: string;
    calculationDetails: any;
  }>;
  totalAmount: number;
  commitmentEligibility: { eligible: boolean; totalLateMinutes: number; maxAllowed: number };
  peakDaysEligibility: { eligible: boolean; totalPeakDays: number; presentPeakDays: number };
  overtimeDetails: { totalOvertimeMinutes: number; multiplier: number; amount: number };
}

/**
 * ========== ATTENDANCE API ==========
 * Handles: check-in/check-out, attendance records, grace balance
 */
export const attendanceApi = {
  checkIn: (employeeId: string) => 
    invokeIPC<CheckInResult>('attendance:checkIn', employeeId),

  checkOut: (employeeId: string) => 
    invokeIPC<CheckOutResult>('attendance:checkOut', employeeId),

  getByEmployee: (employeeId: string, filters?: { startDate?: string; endDate?: string }) => 
    invokeIPC<AttendanceData[]>('attendance:getByEmployee', employeeId, filters),

  getDaily: (date?: string) => 
    invokeIPC<AttendanceData[]>('attendance:getDaily', date),

  getMonthlySummary: (employeeId: string, month?: string) => 
    invokeIPC<AttendanceMonthlySummary>('attendance:getMonthlySummary', employeeId, month),

  getGraceBalance: (employeeId: string, month?: string) => 
    invokeIPC<GraceBalanceData>('attendance:getGraceBalance', employeeId, month),

  markAbsent: (employeeId: string, date: string, reason?: string, manualDeductionAmount?: number) => 
    invokeIPC<{ attendance: AttendanceData; deduction: DeductionData }>('attendance:markAbsent', employeeId, date, reason, manualDeductionAmount),

  getToday: () => 
    invokeIPC<string>('attendance:getToday'),

  getCurrentMonth: () => 
    invokeIPC<string>('attendance:getCurrentMonth'),

  isPeakDay: (date?: string) => 
    invokeIPC<boolean>('attendance:isPeakDay', date),

  getTodayStatus: () => 
    invokeIPC<{ date: string; isPeakDay: boolean; records: AttendanceData[] }>('attendance:getTodayStatus'),

  createManualAttendance: (data: { employeeId: string; date: string; checkInTime?: Date | string; checkOutTime?: Date | string }) => 
    invokeIPC<AttendanceData>('attendance:createManualAttendance', data),

  updateAttendance: (attendanceId: string, updates: Partial<AttendanceData>, adminId?: string) => 
    invokeIPC<AttendanceData>('attendance:updateAttendance', attendanceId, updates, adminId),

  delete: (attendanceId: string) => 
    invokeIPC<boolean>('attendance:delete', attendanceId),
};

/**
 * ========== DEDUCTION API ==========
 * Handles: deduction records, summaries, manual deductions
 */
export const deductionApi = {
  getByEmployee: (employeeId: string, filters?: { startDate?: string; endDate?: string }) => 
    invokeIPC<DeductionData[]>('deduction:getByEmployee', employeeId, filters),

  getMonthlySummary: (employeeId: string, month: string) => 
    invokeIPC<DeductionSummary>('deduction:getMonthlySummary', employeeId, month),

  createManual: (employeeId: string, date: string, amount: number, reason: string, type?: string, accountId?: string) => 
    invokeIPC<DeductionData>('deduction:createManual', employeeId, date, amount, reason, type, accountId),

  getAll: (filters?: { month?: string; employeeId?: string; type?: string; startDate?: string; endDate?: string }) => 
    invokeIPC<DeductionData[]>('deduction:getAll', filters),

  update: (deductionId: string, updates: Partial<DeductionData>) => 
    invokeIPC<DeductionData>('deduction:update', deductionId, updates),

  delete: (deductionId: string) => 
    invokeIPC<{ success: boolean }>('deduction:delete', deductionId),
};

/**
 * ========== INCENTIVE API ==========
 * Handles: incentive records, calculations, summaries
 */
export const incentiveApi = {
  getByEmployee: (employeeId: string, filters?: { startMonth?: string; endMonth?: string }) => 
    invokeIPC<IncentiveData[]>('incentive:getByEmployee', employeeId, filters),

  getMonthlySummary: (employeeId: string, month: string) => 
    invokeIPC<IncentiveSummary>('incentive:getMonthlySummary', employeeId, month),

  calculate: (employeeId: string, month: string) => 
    invokeIPC<IncentiveCalculation>('incentive:calculate', employeeId, month),

  saveMonthly: (employeeId: string, month: string) => 
    invokeIPC<IncentiveCalculation>('incentive:saveMonthly', employeeId, month),

  checkCommitment: (employeeId: string, month: string) => 
    invokeIPC<{ eligible: boolean; totalLateMinutes: number; maxAllowed: number }>('incentive:checkCommitment', employeeId, month),

  checkPeakDays: (employeeId: string, month: string) => 
    invokeIPC<{ eligible: boolean; totalPeakDays: number; presentPeakDays: number }>('incentive:checkPeakDays', employeeId, month),

  createManual: (employeeId: string, month: string, amount: number, type: string, description: string) => 
    invokeIPC<IncentiveData>('incentive:createManual', employeeId, month, amount, type, description),

  getAll: (filters?: { employeeId?: string; type?: string; month?: string; startMonth?: string; endMonth?: string }) => 
    invokeIPC<IncentiveData[]>('incentive:getAll', filters),

  delete: (incentiveId: string) => 
    invokeIPC<{ success: boolean }>('incentive:delete', incentiveId),

  update: (incentiveId: string, updates: Partial<IncentiveData>) => 
    invokeIPC<IncentiveData>('incentive:update', incentiveId, updates),
};

/**
 * ========== ATTENDANCE RULE API ==========
 * Handles: rule management for admins
 */
export const attendanceRuleApi = {
  getAll: () => 
    invokeIPC<AttendanceRules>('attendanceRule:getAll'),

  getAllDetailed: () => 
    invokeIPC<AttendanceRuleData[]>('attendanceRule:getAllDetailed'),

  get: (key: string) => 
    invokeIPC<any>('attendanceRule:get', key),

  update: (key: string, value: any, effectiveFrom?: Date | string, createdBy?: string) => 
    invokeIPC<AttendanceRuleData>('attendanceRule:update', key, value, effectiveFrom, createdBy),

  getHistory: (key: string) => 
    invokeIPC<AttendanceRuleData[]>('attendanceRule:getHistory', key),

  resetToDefault: (key: string, createdBy?: string) => 
    invokeIPC<AttendanceRuleData>('attendanceRule:resetToDefault', key, createdBy),

  seedDefaults: () => 
    invokeIPC<{ success: boolean }>('attendanceRule:seedDefaults'),
};

/**
 * ========== ACKNOWLEDGMENT API ==========
 * Handles: employee policy acknowledgments
 */
export const acknowledgmentApi = {
  create: (employeeId: string, signature?: string, ipAddress?: string) => 
    invokeIPC<AcknowledgmentData>('acknowledgment:create', employeeId, signature, ipAddress),

  getByEmployee: (employeeId: string) => 
    invokeIPC<AcknowledgmentData | null>('acknowledgment:getByEmployee', employeeId),

  getHistory: (employeeId: string) => 
    invokeIPC<AcknowledgmentData[]>('acknowledgment:getHistory', employeeId),

  getAllStatus: () => 
    invokeIPC<Array<{ employee: EmployeeData; hasAcknowledged: boolean; acknowledgment: AcknowledgmentData | null }>>('acknowledgment:getAllStatus'),

  hasAcknowledged: (employeeId: string) => 
    invokeIPC<boolean>('acknowledgment:hasAcknowledged', employeeId),
};

/**
 * ========== ATTENDANCE REPORT API ==========
 * Handles: comprehensive attendance reports
 */
export const attendanceReportApi = {
  getEmployeeReport: (employeeId: string, month: string) => 
    invokeIPC<EmployeeAttendanceReport>('attendanceReport:getEmployeeReport', employeeId, month),

  getMonthlyCommitment: (month: string) => 
    invokeIPC<MonthlyCommitmentReport>('attendanceReport:getMonthlyCommitment', month),

  getDeductions: (startDate: string, endDate: string) => 
    invokeIPC<{
      period: { startDate: string; endDate: string };
      totalAmount: number;
      totalCount: number;
      byEmployee: Array<{ employee: EmployeeData; totalAmount: number; count: number; deductions: DeductionData[] }>;
      byType: Record<string, { totalAmount: number; count: number }>;
      deductions: DeductionData[];
    }>('attendanceReport:getDeductions', startDate, endDate),

  getOvertime: (startDate: string, endDate: string) => 
    invokeIPC<{
      period: { startDate: string; endDate: string };
      totalMinutes: number;
      totalDays: number;
      byEmployee: Array<{ employee: EmployeeData; totalMinutes: number; days: number; estimatedAmount?: number }>;
      records: AttendanceData[];
    }>('attendanceReport:getOvertime', startDate, endDate),

  getPeakDays: (month: string) => 
    invokeIPC<PeakDaysReport>('attendanceReport:getPeakDays', month),
};

/**
 * ========== EMPLOYEE HOLIDAY API ==========
 * Handles: employee weekly off-days and vacations
 */
export interface EmployeeHolidayData {
  id: string;
  employeeId: string;
  type: 'weekly' | 'vacation' | 'sick' | 'official' | 'unpaid';
  dayOfWeek?: number;
  dayName?: string;
  startDate?: string;
  endDate?: string;
  reason?: string;
  isApproved: boolean;
  createdBy?: string;
  notes?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface EmployeeHolidaySummary {
  month: string;
  weeklyDaysOff: string[];
  weeklyOffCount: number;
  vacationDays: number;
  sickDays: number;
  officialDays: number;
  unpaidDays: number;
  totalHolidays: number;
  holidays: EmployeeHolidayData[];
}

export const employeeHolidayApi = {
  getByEmployee: (employeeId: string, filters?: { type?: string; startDate?: string; endDate?: string }) => 
    invokeIPC<EmployeeHolidayData[]>('employeeHoliday:getByEmployee', employeeId, filters),

  getWeeklyDaysOff: (employeeId: string) => 
    invokeIPC<Array<{ dayOfWeek: number; dayName: string }>>('employeeHoliday:getWeeklyDaysOff', employeeId),

  setWeeklyDaysOff: (employeeId: string, daysOfWeek: number[]) => 
    invokeIPC<EmployeeHolidayData[]>('employeeHoliday:setWeeklyDaysOff', employeeId, daysOfWeek),

  addHoliday: (employeeId: string, data: { 
    type: string; 
    startDate: string; 
    endDate?: string; 
    reason?: string; 
    isApproved?: boolean;
    notes?: string;
  }) => 
    invokeIPC<EmployeeHolidayData>('employeeHoliday:add', employeeId, data),

  deleteHoliday: (holidayId: string) => 
    invokeIPC<boolean>('employeeHoliday:delete', holidayId),

  isHoliday: (employeeId: string, date: string) => 
    invokeIPC<{ isHoliday: boolean; type?: string; dayName?: string; reason?: string }>('employeeHoliday:isHoliday', employeeId, date),

  getMonthlySummary: (employeeId: string, month: string) => 
    invokeIPC<EmployeeHolidaySummary>('employeeHoliday:getMonthlySummary', employeeId, month),

  getAllWithHolidays: () => 
    invokeIPC<Array<{ employee: EmployeeData; weeklyDaysOff: Array<{ dayOfWeek: number; dayName: string }> }>>('employeeHoliday:getAllWithHolidays'),

  getTodayHolidays: () =>
    invokeIPC<{ [employeeId: string]: { isHoliday: boolean; type?: string; dayName?: string; reason?: string } }>('employeeHoliday:getTodayHolidays'),
};

/**
 * ========== COMMISSION SYSTEM API ==========
 * Handles: commission settings, service/product commissions, commission logs
 */

// Commission Types
export interface CommissionSettings {
  employeeId: string;
  employeeName: string;
  salaryType: 'salary_only' | 'commission_only' | 'salary_plus_commission';
  fixedSalary: number;
  defaultCommissionType: 'percentage' | 'fixed';
  defaultCommissionValue: number;
  commissionPeriod: 'daily' | 'monthly';
  salaryThreshold: number;
  commissionOnExcess: number;
  defaultProductCommission: number;
  deductionFullDayValue?: number;
  deductionHalfDayValue?: number;
  salaryPeriod?: 'daily' | 'weekly' | 'monthly';
}

export interface ServiceCommissionData {
  id: string;
  employeeId: string;
  serviceId: string;
  commissionType: 'percentage' | 'fixed';
  commissionValue: number;
  isActive: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  service?: {
    id: string;
    name: string;
    price: number;
  };
}

export interface ProductCommissionData {
  id: string;
  employeeId: string;
  productId: string | null;
  commissionType: 'percentage' | 'fixed';
  commissionValue: number;
  isDefault: boolean;
  isActive: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  product?: {
    id: string;
    name: string;
    price: number;
  };
}

export interface CommissionLogData {
  id: string;
  employeeId: string;
  invoiceId: string;
  itemType: 'service' | 'product';
  itemId: string;
  itemName: string;
  itemPrice: number;
  commissionType: 'percentage' | 'fixed';
  commissionValue: number;
  commissionAmount: number;
  period: 'daily' | 'monthly';
  periodDate: string;
  isPaid: boolean;
  paidAt?: Date | string;
  createdAt: Date | string;
}

export interface DailyCommissionReport {
  employeeId: string;
  employeeName: string;
  date: string;
  commissions: CommissionLogData[];
  summary: {
    totalCommission: number;
    totalServiceCommission: number;
    totalProductCommission: number;
    totalSales: number;
    totalServiceSales: number;
    totalProductSales: number;
    serviceCount: number;
    productCount: number;
  };
}

export interface MonthlyCommissionReport {
  employeeId: string;
  employeeName: string;
  year: number;
  month: number;
  periodStart: string;
  periodEnd: string;
  commissions: CommissionLogData[];
  dailyBreakdown: Array<{
    date: string;
    services: CommissionLogData[];
    products: CommissionLogData[];
    totalCommission: number;
    totalSales: number;
  }>;
  summary: {
    totalCommission: number;
    totalServiceCommission: number;
    totalProductCommission: number;
    totalSales: number;
    totalServiceSales: number;
    totalProductSales: number;
    serviceCount: number;
    productCount: number;
  };
}

export interface SalaryCalculation {
  employeeId: string;
  employeeName: string;
  year: number;
  month: number;
  periodStart: string;
  periodEnd: string;
  salaryType: string;
  calculation: {
    type: string;
    baseSalary?: number;
    totalSales?: number;
    threshold?: number;
    excessAmount?: number;
    commissionRate?: number;
    excessCommission?: number;
    totalCommission?: number;
    serviceCommission?: number;
    productCommission?: number;
    totalDue: number;
    note?: string;
  };
  commissionSummary: {
    totalCommission: number;
    totalServiceCommission: number;
    totalProductCommission: number;
    totalSales: number;
    totalServiceSales: number;
    totalProductSales: number;
    serviceCount: number;
    productCount: number;
  };
  dailyBreakdown: Array<{
    date: string;
    services: CommissionLogData[];
    products: CommissionLogData[];
    totalCommission: number;
    totalSales: number;
  }>;
}

export const commissionApi = {
  // Commission Settings
  getSettings: (employeeId: string) => 
    invokeIPC<CommissionSettings>('commission:get-settings', employeeId),
  
  updateSettings: (employeeId: string, data: Partial<CommissionSettings>) => 
    invokeIPC<CommissionSettings>('commission:update-settings', employeeId, data),
  
  // Service Commissions
  getServiceCommission: (employeeId: string, serviceId: string) => 
    invokeIPC<{ commissionType: string; commissionValue: number; isCustom: boolean }>('commission:get-service-commission', employeeId, serviceId),
  
  getServiceCommissions: (employeeId: string) => 
    invokeIPC<ServiceCommissionData[]>('commission:get-service-commissions', employeeId),
  
  setServiceCommission: (employeeId: string, serviceId: string, data: { 
    commissionType: 'percentage' | 'fixed'; 
    commissionValue: number; 
    isActive?: boolean;
  }) => 
    invokeIPC<ServiceCommissionData>('commission:set-service-commission', employeeId, serviceId, data),
  
  deleteServiceCommission: (commissionId: string) => 
    invokeIPC<boolean>('commission:delete-service-commission', commissionId),
  
  // Product Commissions
  getProductCommission: (employeeId: string, productId?: string) => 
    invokeIPC<{ commissionType: string; commissionValue: number; isCustom: boolean }>('commission:get-product-commission', employeeId, productId),
  
  getProductCommissions: (employeeId: string) => 
    invokeIPC<ProductCommissionData[]>('commission:get-product-commissions', employeeId),
  
  setProductCommission: (employeeId: string, productId: string | null, data: { 
    commissionType: 'percentage' | 'fixed'; 
    commissionValue: number; 
    isDefault?: boolean;
    isActive?: boolean;
  }) => 
    invokeIPC<ProductCommissionData>('commission:set-product-commission', employeeId, productId, data),
  
  deleteProductCommission: (commissionId: string) => 
    invokeIPC<boolean>('commission:delete-product-commission', commissionId),
  
  // Commission Log
  getLog: (filters?: {
    employeeId?: string;
    invoiceId?: string;
    startDate?: string;
    endDate?: string;
    isPaid?: boolean;
    period?: 'daily' | 'monthly';
    limit?: number;
    offset?: number;
  }) => 
    invokeIPC<CommissionLogData[]>('commission:get-log', filters),
  
  markAsPaid: (commissionIds: string[]) => 
    invokeIPC<{ count: number }>('commission:mark-as-paid', commissionIds),
    
  updateLog: (id: string, data: Partial<CommissionLogData>) =>
    invokeIPC<CommissionLogData>('commission:update-log', id, data),

  deleteLog: (id: string) =>
    invokeIPC<void>('commission:delete-log', id),
};

/**
 * ========== SALARY REPORT API ==========
 * Handles: daily/monthly reports, salary calculations
 */
export const salaryReportApi = {
  getDailyReport: (employeeId: string, date: string) => 
    invokeIPC<DailyCommissionReport>('salary:get-daily-report', employeeId, date),
  
  getMonthlyReport: (employeeId: string, year: number, month: number) => 
    invokeIPC<MonthlyCommissionReport>('salary:get-monthly-report', employeeId, year, month),
  
  calculateMonthlySalary: (employeeId: string, year: number, month: number) => 
    invokeIPC<SalaryCalculation>('salary:calculate-monthly', employeeId, year, month),
  
  getAllMonthlySalaries: (year: number, month: number) => 
    invokeIPC<SalaryCalculation[]>('salary:get-all-monthly', year, month),
    
  getEmployeeSummary: (employeeId: string, period: 'daily' | 'weekly' | 'monthly', date: string, endDate?: string) =>
    invokeIPC<EmployeeSummary>('salary:get-employee-summary', employeeId, period, date, endDate),
};

export interface EmployeeSummary {
  employeeId: string;
  employeeName: string;
  period: string;
  periodType: 'daily' | 'weekly' | 'monthly';
  startDate: string;
  endDate: string;
  salaryType: 'salary_only' | 'commission_only' | 'salary_plus_commission';
  summary: {
    serviceCount: number;
    productCount: number;
    totalWork: number;
    totalServiceSales: number;
    totalProductSales: number;
    totalCommission: number;
    totalServiceCommission: number;
    totalProductCommission: number;
    baseSalary: number;
    totalDeductions: number;
    bonuses?: Array<{
      ruleId: number;
      ruleName: string;
      period: string;
      count: number;
      totalReward: number;
      details?: any[];
    }>;
    totalBonuses?: number;
    netPay: number;
    dailyBreakdown?: Array<{
        date: string;
        totalSales: number;
        totalCommission: number;
        baseSalary: number;
        [key: string]: any;
    }>;
  };
}

export interface BonusRuleData {
  id: number;
  name: string;
  targetAmount: number;
  rewardAmount: number;
  period: 'daily' | 'weekly' | 'monthly';
  type: 'sales_target';
  scope: 'all' | 'specific';
  employeeIds: any[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const bonusApi = {
  getRules: () => invokeIPC<BonusRuleData[]>("bonus:get-rules"),
  getRule: (id: number) => invokeIPC<BonusRuleData>("bonus:get-rule", id),
  createRule: (data: Partial<BonusRuleData>) => invokeIPC<BonusRuleData>("bonus:create-rule", data),
  updateRule: (id: number, data: Partial<BonusRuleData>) => invokeIPC<BonusRuleData>("bonus:update-rule", id, data),
  deleteRule: (id: number) => invokeIPC<void>("bonus:delete-rule", id),
};

export interface SalaryAdjustmentData {
    id: string;
    employeeId: string;
    date: string;
    amount: number;
    reason: string;
    type: string;
    notes?: string;
    createdAt?: string;
}

export const salaryAdjustmentApi = {
    create: (data: Partial<SalaryAdjustmentData>) => invokeIPC<SalaryAdjustmentData>("salary-adjustment:create", data),
    getByDate: (employeeId: string, date: string) => invokeIPC<SalaryAdjustmentData[]>("salary-adjustment:get-by-date", employeeId, date),
    getByRange: (employeeId: string, startDate: string, endDate: string) => invokeIPC<SalaryAdjustmentData[]>("salary-adjustment:get-by-range", employeeId, startDate, endDate),
    update: (id: string, data: Partial<SalaryAdjustmentData>) => invokeIPC<SalaryAdjustmentData>("salary-adjustment:update", id, data),
    delete: (id: string) => invokeIPC<void>("salary-adjustment:delete", id),
};

export interface SystemLogData {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error' | 'security';
  status: 'success' | 'failed';
  action: string;
  entityType?: string;
  entityId?: string;
  summary?: string;
  actorId?: string;
  actorName?: string;
  actorRole?: string;
  beforeData?: any;
  afterData?: any;
  metadata?: any;
  errorMessage?: string;
  syncStatus: 'pending' | 'synced' | 'failed' | 'skipped';
}

export const auditLogApi = {
  getAll: (filters?: {
    limit?: number;
    offset?: number;
    level?: string;
    status?: string;
    syncStatus?: string;
    action?: string;
    entityType?: string;
    actorId?: string;
    startDate?: string;
    endDate?: string;
  }) => invokeIPC<{ data: SystemLogData[]; meta: any }>("auditLogs:getAll", filters),
  syncPending: (endpoint?: string) => invokeIPC<any>("auditLogs:syncPending", endpoint),
};
