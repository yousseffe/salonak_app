import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const SalaryAdjustment = sequelize.define('SalaryAdjustment', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  employeeId: {
    type: DataTypes.UUID,
    allowNull: false,
    // Foreign key logic is implicit
  },
  date: {
    type: DataTypes.STRING, // YYYY-MM-DD
    allowNull: false,
  },
  amount: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    allowNull: false,
    comment: 'Positive for addition, negative for deduction'
  },
  reason: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  type: {
      type: DataTypes.STRING, // 'manual_bonus', 'manual_deduction', 'correction'
      defaultValue: 'manual',
  },
  notes: {
      type: DataTypes.TEXT,
      allowNull: true
  }
}, {
    tableName: 'SalaryAdjustments'
});

export default SalaryAdjustment;
