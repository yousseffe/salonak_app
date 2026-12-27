import { DataTypes } from "sequelize";
import { getDatabase } from "../config/database.js";

const sequelize = getDatabase();

export const Invoice = sequelize.define(
  "Invoice",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    invoiceNumber: {
      type: DataTypes.STRING,
      allowNull: false,
      // unique: true,
    },
    customerId: {
      type: DataTypes.UUID,
      allowNull: true,
    },
    customerName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    customerPhone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    items: {
      type: DataTypes.JSON, // Array of items: [{ type, id, name, price, quantity }]
      allowNull: false,
      defaultValue: [],
    },
    subtotal: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
    },
    discountAmount: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
    },
    discountType: {
      type: DataTypes.STRING, // 'percentage' or 'fixed'
      allowNull: true,
    },
    discountValue: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },
    total: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
    },
    paymentMethod: {
      type: DataTypes.STRING, // 'cash', 'card', 'other' - DEPRECATED, use paymentBreakdown
      allowNull: true,
    },
    paymentBreakdown: {
      type: DataTypes.JSON, // Array of { method, amount, accountId }
      allowNull: true,
      defaultValue: [],
    },
    headerMeta: {
      type: DataTypes.JSON, // Array of { key, value, icon? }
      allowNull: true,
      defaultValue: [],
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    isVoided: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    isDraft: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {},
);

export default Invoice;
