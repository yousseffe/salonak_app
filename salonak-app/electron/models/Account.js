import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const Account = sequelize.define('Account', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.STRING, // e.g., 'cash', 'bank', 'card'
    allowNull: false,
  },
  balance: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
    allowNull: false,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  details: {
    type: DataTypes.JSON, // Additional details like bank account number
    allowNull: true,
  },
});

export default Account;
