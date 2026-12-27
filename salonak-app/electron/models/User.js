import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true,
    },
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.ENUM('admin', 'staff'),
    defaultValue: 'staff',
  },
  lastLogin: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  resetOTP: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  resetOTPExpiry: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  // Options
});

export default User;
