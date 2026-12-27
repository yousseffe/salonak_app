import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const Attendance = sequelize.define('Attendance', {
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
  date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  checkInTime: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  checkOutTime: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  checkInSource: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  checkOutSource: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  checkInSourceEventId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  checkOutSourceEventId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  lateMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false,
  },
  overtimeMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false,
  },
  earlyDepartureMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false,
  },
  status: {
    type: DataTypes.ENUM('present', 'absent', 'late', 'half-day'),
    defaultValue: 'present',
  },
  isPeakDay: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  graceMinutesUsed: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false,
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

export default Attendance;
