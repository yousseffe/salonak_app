import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const AttendanceAuditLog = sequelize.define('AttendanceAuditLog', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  entityType: {
    type: DataTypes.ENUM('attendance', 'deduction', 'incentive', 'rule', 'grace-balance'),
    allowNull: false,
  },
  entityId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  action: {
    type: DataTypes.ENUM('create', 'update', 'delete', 'calculate'),
    allowNull: false,
  },
  oldValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const rawValue = this.getDataValue('oldValue');
      try {
        return JSON.parse(rawValue);
      } catch {
        return rawValue;
      }
    },
    set(value) {
      this.setDataValue('oldValue', typeof value === 'string' ? value : JSON.stringify(value));
    },
  },
  newValue: {
    type: DataTypes.TEXT,
    allowNull: true,
    get() {
      const rawValue = this.getDataValue('newValue');
      try {
        return JSON.parse(rawValue);
      } catch {
        return rawValue;
      }
    },
    set(value) {
      this.setDataValue('newValue', typeof value === 'string' ? value : JSON.stringify(value));
    },
  },
  reason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  performedBy: {
    type: DataTypes.UUID,
    allowNull: true,
    // Foreign key removed for safer database restore
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

export default AttendanceAuditLog;
