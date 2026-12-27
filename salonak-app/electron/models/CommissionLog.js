import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

/**
 * CommissionLog Model
 * Records all commission transactions for tracking and reporting
 */
export const CommissionLog = sequelize.define('CommissionLog', {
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
  invoiceId: {
    type: DataTypes.UUID,
    allowNull: false,
    // Foreign key removed for safer database restore
  },
  itemType: {
    type: DataTypes.ENUM('service', 'product'),
    allowNull: false,
  },
  itemId: {
    type: DataTypes.UUID,
    allowNull: false,
    comment: 'References either Service.id or Product.id',
  },
  itemName: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'Snapshot of item name at time of sale',
  },
  itemPrice: {
    type: DataTypes.FLOAT,
    allowNull: false,
    comment: 'Price of the item at time of sale',
  },
  commissionType: {
    type: DataTypes.ENUM('percentage', 'fixed'),
    allowNull: false,
  },
  commissionValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
    comment: 'The commission rate or amount used in calculation',
  },
  commissionAmount: {
    type: DataTypes.FLOAT,
    allowNull: false,
    comment: 'Calculated commission amount',
  },
  period: {
    type: DataTypes.ENUM('daily', 'weekly', 'monthly'),
    allowNull: false,
    comment: 'فترة القبض للعمولة (يومي/أسبوعي/شهري)',
  },
  periodDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    comment: 'Date used for grouping commissions',
  },
  isPaid: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  paidAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  createdAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  timestamps: false,
  indexes: [
    {
      fields: ['employeeId', 'periodDate']
    },
    {
      fields: ['invoiceId']
    },
    {
      fields: ['isPaid']
    }
  ]
});

export default CommissionLog;
