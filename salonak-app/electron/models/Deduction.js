import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const Deduction = sequelize.define('Deduction', {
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
  attendanceId: {
    type: DataTypes.UUID,
    allowNull: true,
    // Foreign key removed for safer database restore
  },
  date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  amount: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
  },
  reason: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.ENUM('late', 'absent', 'peak-absent', 'half-day', 'other', 'withdrawal'),
    defaultValue: 'other',
  },
  lateMinutes: {
    type: DataTypes.INTEGER,
    nullable: true,
  },
  ruleApplied: {
    type: DataTypes.JSON,
    nullable: true,
  },
  isAutoCalculated: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  }
});

export default Deduction;
