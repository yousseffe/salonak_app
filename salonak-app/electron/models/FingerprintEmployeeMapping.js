import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const FingerprintEmployeeMapping = sequelize.define('FingerprintEmployeeMapping', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  deviceId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  deviceUserId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  employeeId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
}, {
  indexes: [
    { unique: true, fields: ['deviceId', 'deviceUserId'] },
    { unique: true, fields: ['deviceId', 'employeeId'] },
  ],
});

export default FingerprintEmployeeMapping;
