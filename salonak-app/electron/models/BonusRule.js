import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const BonusRule = sequelize.define('BonusRule', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'اسم الحافز (مثلاً: هدف يومي 1000)',
  },
  targetAmount: {
    type: DataTypes.FLOAT,
    allowNull: false,
    comment: 'المبلغ المطلوب تحقيقه',
  },
  rewardAmount: {
    type: DataTypes.FLOAT,
    allowNull: false,
    comment: 'قيمة المكافأة',
  },
  period: {
    type: DataTypes.ENUM('daily', 'weekly', 'monthly'),
    allowNull: false,
    defaultValue: 'daily',
    comment: 'فترة الحساب (يومي/أسبوعي/شهري)',
  },
  type: {
    type: DataTypes.ENUM('sales_target'),
    defaultValue: 'sales_target',
    allowNull: false,
  },
  scope: {
    type: DataTypes.ENUM('all', 'specific'),
    defaultValue: 'all',
    comment: 'كل الموظفين أم موظفين محددين',
  },
  employeeIds: {
    type: DataTypes.JSON, // SQLite supports JSON text
    allowNull: true,
    defaultValue: [],
    comment: 'قائمة بمعرفات الموظفين المشمولين (في حالة specific)',
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  timestamps: true,
});

export default BonusRule;
