import os from 'os';
import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const SystemLog = sequelize.define('SystemLog', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  timestamp: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    allowNull: false,
  },
  level: {
    type: DataTypes.ENUM('info', 'warning', 'error', 'security'),
    defaultValue: 'info',
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('success', 'failed'),
    defaultValue: 'success',
    allowNull: false,
  },
  action: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  entityType: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  entityId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  summary: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  actorId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  actorName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  actorRole: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  beforeData: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  afterData: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  metadata: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  deviceName: {
    type: DataTypes.STRING,
    defaultValue: os.hostname(),
  },
  syncStatus: {
    type: DataTypes.ENUM('pending', 'synced', 'failed', 'skipped'),
    defaultValue: 'pending',
    allowNull: false,
  },
  syncAttempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  syncedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
});

export default SystemLog;
