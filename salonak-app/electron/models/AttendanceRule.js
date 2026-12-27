import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const AttendanceRule = sequelize.define('AttendanceRule', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  key: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  value: {
    type: DataTypes.JSON,
    allowNull: false,
  },
  description: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  effectiveFrom: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  createdBy: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  defaultValue: {
    type: DataTypes.JSON,
    allowNull: true,
  }
});

export default AttendanceRule;
