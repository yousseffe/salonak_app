import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const EmployeeAcknowledgment = sequelize.define('EmployeeAcknowledgment', {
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
  acknowledgedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
  policyVersion: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: '1.0',
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  signature: {
    type: DataTypes.TEXT, // Could store a base64 signature image
    allowNull: true,
  },
  agreementText: {
    type: DataTypes.TEXT,
    allowNull: true,
    defaultValue: 'أقر بأنني قرأت وفهمت سياسة الحضور والانصراف وأوافق على جميع الشروط والأحكام المذكورة.',
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

export default EmployeeAcknowledgment;
