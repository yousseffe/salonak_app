import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const ServiceExecution = sequelize.define('ServiceExecution', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  invoiceId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  employeeId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  employeeName: { // Snapshot
    type: DataTypes.STRING,
    allowNull: false,
  },
  serviceId: {
    type: DataTypes.UUID,
    allowNull: true, // Could be null for custom items
  },
  serviceName: { // Snapshot
    type: DataTypes.STRING,
    allowNull: false,
  },
  servicePrice: { // Snapshot: The price sold at
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
  },
  commissionAmount: { // Queryable directly
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
  },
  date: { // For fast date filtering without joining Invoice
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
  },
});

export default ServiceExecution;
