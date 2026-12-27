import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const FingerprintEvent = sequelize.define('FingerprintEvent', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  deviceId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  eventKey: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  deviceSerialNumber: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  deviceUserId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  deviceTimestamp: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'pending',
  },
  action: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  employeeId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  attendanceId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  processingAttempts: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  errorCode: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  processedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  indexes: [
    { unique: true, fields: ['eventKey'] },
    { fields: ['deviceId', 'deviceTimestamp'] },
    { fields: ['status', 'createdAt'] },
  ],
});

export default FingerprintEvent;
