import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

/**
 * EmployeeProductCommission Model
 * Stores custom commission rates for products per employee
 * If productId is null and isDefault is true, it applies to all products
 */
export const EmployeeProductCommission = sequelize.define('EmployeeProductCommission', {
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
  productId: {
    type: DataTypes.UUID,
    allowNull: true, // null means default for all products
    // Foreign key removed for safer database restore
  },
  commissionType: {
    type: DataTypes.ENUM('percentage', 'fixed'),
    allowNull: false,
    defaultValue: 'fixed',
  },
  commissionValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 50, // Default 50 EGP per product
  },
  isDefault: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: 'True if this commission applies to all products for this employee',
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  updatedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  timestamps: true,
  indexes: []
});

export default EmployeeProductCommission;
