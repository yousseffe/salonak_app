import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const MonthlyGraceBalance = sequelize.define('MonthlyGraceBalance', {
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
  month: {
    type: DataTypes.STRING, // YYYY-MM
    allowNull: false,
  },
  totalMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 120, // Default 120 minutes
  },
  usedMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  remainingMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 120,
  }
});

export default MonthlyGraceBalance;
