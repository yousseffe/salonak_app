import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

/**
 * Employee Model - Advanced Salary & Commission System
 * 
 * نظام المرتبات والعمولات المتقدم:
 * - مرتب ثابت فقط (salary_only): المرتب = fixedSalary, لا عمولة
 * - عمولة فقط (commission_only): لا مرتب, العمولة = مجموع عمولات الخدمات
 * - مرتب + عمولة (salary_plus_commission): المرتب + عمولة على ما يزيد عن المرتب
 * 
 * ملاحظات هامة:
 * - لا توجد قيم افتراضية مخفية
 * - أي قيمة غير موجودة = 0
 * - لا توجد عمولة سالبة
 * - العمولة تُحسب من جدول EmployeeServiceCommission (ربط الموظف بالخدمة)
 */
export const Employee = sequelize.define('Employee', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  mobile: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  
  // ========== LEGACY FIELDS (للتوافق العكسي) ==========
  type: {
    type: DataTypes.ENUM('salary', 'commission', 'both'),
    allowNull: true,
    comment: 'Legacy type field - use salaryType instead',
  },
  commissionType: {
    type: DataTypes.ENUM('percentage', 'fixed'),
    allowNull: true,
    comment: 'Legacy commission type - use EmployeeServiceCommission table instead',
  },
  commissionValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
    comment: 'Legacy commission value - use EmployeeServiceCommission table instead',
  },
  
  // ========== NEW SALARY SYSTEM ==========
  
  /**
   * نوع نظام المرتب:
   * - salary_only: مرتب ثابت فقط (نسبة العمولة = 0%)
   * - commission_only: عمولة فقط (المرتب = 0)
   * - salary_plus_commission: مرتب ثابت + عمولة على الفائض
   */
  salaryType: {
    type: DataTypes.ENUM('salary_only', 'commission_only', 'salary_plus_commission'),
    allowNull: true,
    comment: 'نوع نظام المرتب',
  },
  
  /**
   * المرتب الأساسي الثابت
   * - يُستخدم مباشرة في salary_only و salary_plus_commission
   * - يكون 0 في حالة commission_only
   */
  fixedSalary: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    allowNull: true,
    comment: 'المرتب الأساسي الثابت',
  },
  
  /**
   * فترة القبض:
   * - daily: يومي
   * - weekly: أسبوعي
   * - monthly: شهري
   * 
   * ملاحظة: تؤثر على طريقة عرض الملخص فقط، لا تؤثر على منطق الحساب
   */
  salaryPeriod: {
    type: DataTypes.ENUM('daily', 'weekly', 'monthly'),
    defaultValue: 'monthly',
    allowNull: true,
    comment: 'فترة القبض (يومي/أسبوعي/شهري) - للعرض فقط',
  },
  
  // ========== LEGACY COMMISSION FIELDS (للتوافق العكسي) ==========
  
  defaultCommissionType: {
    type: DataTypes.ENUM('percentage', 'fixed'),
    allowNull: true,
    comment: 'Legacy - العمولة الآن تُحسب من EmployeeServiceCommission',
  },
  
  defaultCommissionValue: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    allowNull: true,
    comment: 'Legacy - العمولة الآن تُحسب من EmployeeServiceCommission',
  },
  
  commissionPeriod: {
    type: DataTypes.ENUM('daily', 'monthly'),
    allowNull: true,
    comment: 'Legacy - استخدم salaryPeriod بدلاً منه',
  },
  
  salaryThreshold: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    allowNull: true,
    comment: 'Legacy - الآن يساوي fixedSalary تلقائياً',
  },
  
  commissionOnExcess: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    allowNull: true,
    comment: 'Legacy - نسبة العمولة على الفائض (غير مستخدم في النظام الجديد)',
  },
  
  defaultProductCommission: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    allowNull: true,
    comment: 'عمولة المنتجات الافتراضية',
  },
  
  // ========== DEDUCTION VALUES (مطلوبة - يدخلها الأدمن) ==========
  
  deductionFullDayValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
    comment: 'قيمة اليوم الكامل (الراتب اليومي / خصم الغياب) - يدخلها الأدمن مباشرة',
  },
  
  deductionHalfDayValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
    comment: 'قيمة نصف اليوم (خصم نصف يوم) - يدخلها الأدمن مباشرة',
  },

  // ========== SHIFT & STATUS ==========
  
  shiftStart: {
    type: DataTypes.TIME,
    defaultValue: '11:00:00',
    allowNull: true,
    comment: 'وقت بداية الشيفت',
  },
  shiftEnd: {
    type: DataTypes.TIME,
    defaultValue: '21:00:00',
    allowNull: true,
    comment: 'وقت نهاية الشيفت',
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: 'هل الموظف نشط',
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  }
});

export default Employee;
