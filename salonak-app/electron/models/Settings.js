import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const Settings = sequelize.define('Settings', {
  // Shop Details
  shopName: {
    type: DataTypes.STRING,
    defaultValue: 'صالونك'
  },
  shopAddress: {
    type: DataTypes.STRING,
    defaultValue: 'العنوان هنا'
  },
  shopPhone: {
    type: DataTypes.STRING,
    defaultValue: '01000000000'
  },
  
  // Branding
  logoPath: {
    type: DataTypes.STRING,
    allowNull: true
  },
  
  // Printing Configuration
  defaultPrinter: {
    type: DataTypes.STRING,
    allowNull: true
  },
  receiptFooter: {
    type: DataTypes.TEXT,
    defaultValue: 'شكراً لزيارتكم\nنتمنى لكم يوماً سعيداً'
  },
  autoPrint: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  
  // Email Server Configuration
  smtpEmail: {
    type: DataTypes.STRING,
    allowNull: true
  },
  smtpPassword: {
    type: DataTypes.STRING,
    allowNull: true
  },
  smtpHost: {
    type: DataTypes.STRING,
    defaultValue: 'smtp.gmail.com'
  },
  smtpPort: {
    type: DataTypes.INTEGER,
    defaultValue: 587
  },
  
  // Tax Configuration
  taxRate: {
    type: DataTypes.FLOAT,
    defaultValue: 0
  },
  enableTax: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
});
