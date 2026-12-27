import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

/**
 * نموذج أيام إجازة الموظف
 * يخزن أيام الإجازة المحددة لكل موظف (أيام الأوف الأسبوعية أو إجازات خاصة)
 */
export const EmployeeHoliday = sequelize.define('EmployeeHoliday', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  employeeId: {
    type: DataTypes.UUID,
    allowNull: false,
    // Foreign key removed for safer database restore
  },
  // نوع الإجازة
  type: {
    type: DataTypes.ENUM('weekly', 'vacation', 'sick', 'official', 'unpaid'),
    defaultValue: 'weekly',
    // weekly = يوم الأوف الأسبوعي
    // vacation = إجازة سنوية
    // sick = إجازة مرضية
    // official = إجازة رسمية
    // unpaid = إجازة بدون مرتب
  },
  // للإجازات الأسبوعية: يوم معين (0=الأحد، 1=الاثنين، ...)
  dayOfWeek: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 0,
      max: 6
    }
  },
  // للإجازات المحددة: تاريخ البداية
  startDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  // للإجازات المحددة: تاريخ النهاية (نفس startDate لو يوم واحد)
  endDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  // سبب الإجازة
  reason: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // هل معتمدة من الأدمن؟
  isApproved: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  // من الذي أضافها
  createdBy: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  // ملاحظات إضافية
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  }
}, {
  indexes: [
    {
      fields: ['employeeId']
    },
    {
      fields: ['type']
    },
    {
      fields: ['employeeId', 'type']
    },
    {
      fields: ['startDate', 'endDate']
    }
  ]
});

export default EmployeeHoliday;
