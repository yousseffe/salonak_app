import { DataTypes } from "sequelize";
import { getDatabase } from "../config/database.js";

const sequelize = getDatabase();

/**
 * Immutable account ledger entry.
 *
 * Amounts are always stored as positive values. The `type` determines whether
 * the entry increases (`income`) or decreases (`expense`) the account balance.
 */
export const AccountTransaction = sequelize.define(
  "AccountTransaction",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    accountId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM("income", "expense", "transfer", "adjustment"),
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      validate: {
        min: 0,
      },
    },
    balanceBefore: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    },
    balanceAfter: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    },
    description: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    referenceType: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    referenceId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    invoiceNumber: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    entryKind: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    idempotencyKey: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    occurredAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
    },
  },
  {
    indexes: [
      { fields: ["accountId", "occurredAt"] },
      { fields: ["referenceType", "referenceId"] },
    ],
  },
);

export default AccountTransaction;
