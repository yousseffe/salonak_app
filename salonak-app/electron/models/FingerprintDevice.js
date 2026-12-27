import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const FingerprintDevice = sequelize.define('FingerprintDevice', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'K40 Pro',
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 4370,
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  pollIntervalSeconds: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 15,
  },
  duplicateWindowSeconds: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 60,
  },
  serialNumber: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  deviceName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  firmware: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  syncFrom: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  lastConnectedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  lastSyncAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  lastClockDriftSeconds: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'not_configured',
  },
  lastError: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
});

export default FingerprintDevice;
