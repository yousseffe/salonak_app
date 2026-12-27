import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

/**
 * EmployeeServiceCommission Model
 * 
 * ربط الموظف بالخدمة (Employee–Service Commission)
 * 
 * نظام العمولة المتعددة:
 * - كل موظف يمكن أن يكون له نسبة عمولة مختلفة لكل خدمة
 * - إذا لم يوجد ربط لخدمة معينة، العمولة = 0%
 * - لا توجد قيم افتراضية مخفية
 * 
 * مثال:
 * | الموظف | الخدمة | نسبة العمولة |
 * | أحمد   | حلاقة  | 20%          |
 * | أحمد   | دقن    | 15%          |
 * | محمد   | حلاقة  | 10%          |
 * | محمد   | صبغة   | 25%          |
 */
export const EmployeeServiceCommission = sequelize.define('EmployeeServiceCommission', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  
  /**
   * معرف الموظف
   */
  employeeId: {
    type: DataTypes.UUID,
    allowNull: false,
    comment: 'معرف الموظف',
  },
  
  /**
   * معرف الخدمة
   */
  serviceId: {
    type: DataTypes.UUID,
    allowNull: false,
    comment: 'معرف الخدمة',
  },
  
  /**
   * نوع العمولة:
   * - percentage: نسبة مئوية من سعر الخدمة
   * - fixed: مبلغ ثابت
   */
  commissionType: {
    type: DataTypes.ENUM('percentage', 'fixed'),
    allowNull: false,
    defaultValue: 'percentage',
    comment: 'نوع العمولة (نسبة أو ثابت)',
  },
  
  /**
   * قيمة العمولة:
   * - إذا كان النوع percentage: القيمة كنسبة مئوية (مثال: 20 = 20%)
   * - إذا كان النوع fixed: المبلغ الثابت بالجنيه
   */
  commissionValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
    comment: 'قيمة العمولة (نسبة أو مبلغ)',
  },
  
  /**
   * هل هذا الربط مفعل
   * - إذا كان false، يتم تجاهل هذا الربط
   */
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: 'هل العمولة مفعلة',
  },
  
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  timestamps: true,
  indexes: [
    // Unique index to ensure one commission per employee-service pair
    {
      unique: true,
      fields: ['employeeId', 'serviceId'],
      name: 'employee_service_unique',
    }
  ]
});

export default EmployeeServiceCommission;
