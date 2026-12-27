import { z } from "zod";

// ============================================
// Authentication Schemas
// ============================================

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "البريد الإلكتروني مطلوب")
    .email("يرجى إدخال بريد إلكتروني صحيح"),
  password: z
    .string()
    .min(1, "كلمة المرور مطلوبة")
    .min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "البريد الإلكتروني مطلوب")
    .email("يرجى إدخال بريد إلكتروني صحيح"),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const verifyOTPSchema = z.object({
  otp: z
    .string()
    .min(6, "رمز التحقق يجب أن يكون 6 أرقام")
    .max(6, "رمز التحقق يجب أن يكون 6 أرقام")
    .regex(/^\d{6}$/, "رمز التحقق يجب أن يحتوي على أرقام فقط"),
});

export type VerifyOTPFormValues = z.infer<typeof verifyOTPSchema>;

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(1, "كلمة المرور مطلوبة")
      .min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل"),
    confirmPassword: z
      .string()
      .min(1, "تأكيد كلمة المرور مطلوب"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "كلمات المرور غير متطابقة",
    path: ["confirmPassword"],
  });

export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(1, "كلمة المرور مطلوبة")
      .min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل"),
    confirmPassword: z
      .string()
      .min(1, "تأكيد كلمة المرور مطلوب"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "كلمات المرور غير متطابقة",
    path: ["confirmPassword"],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

// ============================================
// Customer Schemas
// ============================================

export const customerFormSchema = z.object({
  phone: z
    .string()
    .min(10, "رقم الهاتف يجب أن يكون 10 أرقام على الأقل")
    .max(11, "رقم الهاتف يجب أن يكون 11 رقم كحد أقصى")
    .regex(/^\d+$/, "رقم الهاتف يجب أن يحتوي على أرقام فقط")
    .optional()
    .or(z.literal("")),
  name: z
    .string()
    .max(100, "الاسم طويل جداً")
    .optional()
    .or(z.literal("")),
});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;

// ============================================
// Product Schemas
// ============================================

export const productSchema = z.object({
  name: z
    .string()
    .min(1, "اسم المنتج مطلوب")
    .max(100, "اسم المنتج طويل جداً"),
  price: z
    .string()
    .min(1, "السعر مطلوب")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 0, {
      message: "السعر يجب أن يكون رقماً صحيحاً",
    }),
  quantity: z
    .string()
    .min(1, "الكمية مطلوبة")
    .refine((val) => !isNaN(parseInt(val)) && parseInt(val) >= 0, {
      message: "الكمية يجب أن تكون رقماً صحيحاً",
    }),
  description: z
    .string()
    .max(500, "الوصف طويل جداً")
    .optional()
    .or(z.literal("")),
  lowStockThreshold: z
    .string()
    .refine((val) => !isNaN(parseInt(val)) && parseInt(val) >= 0, {
      message: "حد التنبيه يجب أن يكون رقماً صحيحاً",
    })
    .optional()
    .default("5"),
});

export type ProductFormValues = z.infer<typeof productSchema>;

// ============================================
// Expense Schemas
// ============================================

export const expenseSchema = z.object({
  title: z
    .string()
    .min(1, "عنوان المصروف مطلوب")
    .max(100, "العنوان طويل جداً"),
  amount: z
    .string()
    .min(1, "المبلغ مطلوب")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: "المبلغ يجب أن يكون أكبر من صفر",
    }),
  category: z.enum(["rent", "tools", "electricity", "supplies", "salary", "other"], {
    errorMap: () => ({ message: "يرجى اختيار فئة" }),
  }),
  date: z.date({
    errorMap: () => ({ message: "يرجى اختيار تاريخ صحيح" }),
  }),
  notes: z
    .string()
    .max(500, "الملاحظات طويلة جداً")
    .optional()
    .or(z.literal("")),
});

export type ExpenseFormValues = z.infer<typeof expenseSchema>;

// ============================================
// Invoice Discount Schema
// ============================================

export const discountSchema = z.object({
  type: z.enum(["percentage", "fixed"]),
  value: z
    .string()
    .min(1, "قيمة الخصم مطلوبة")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 0, {
      message: "قيمة الخصم يجب أن تكون رقماً صحيحاً",
    }),
});

export type DiscountFormValues = z.infer<typeof discountSchema>;

// ============================================
// Service Schemas
// ============================================

export const serviceSchema = z.object({
  name: z
    .string()
    .min(1, "اسم الخدمة مطلوب")
    .max(100, "اسم الخدمة طويل جداً"),
  nameAr: z
    .string()
    .min(1, "الاسم بالعربية مطلوب")
    .max(100, "الاسم طويل جداً"),
  price: z
    .string()
    .min(1, "السعر مطلوب")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 0, {
      message: "السعر يجب أن يكون رقماً صحيحاً",
    }),
  icon: z.string().optional(),
});

export type ServiceFormValues = z.infer<typeof serviceSchema>;

// ============================================
// Custom Amount Schema (For Invoice)
// ============================================

export const customAmountSchema = z.object({
  amount: z
    .string()
    .min(1, "المبلغ مطلوب")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: "المبلغ يجب أن يكون أكبر من صفر",
    }),
});

export type CustomAmountFormValues = z.infer<typeof customAmountSchema>;
