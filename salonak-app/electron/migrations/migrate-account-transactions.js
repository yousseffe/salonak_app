import { Op } from "sequelize";
import { getDatabase } from "../config/database.js";
import { AccountTransaction } from "../models/AccountTransaction.js";
import { Invoice } from "../models/Invoice.js";
import { groupPaymentsByAccount } from "../utils/accountTransaction.js";

function parseBreakdown(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Create the account ledger and safely backfill all existing finalized
 * invoices. This migration never changes account balances.
 */
export async function migrateAccountTransactions() {
  await AccountTransaction.sync({ force: false, alter: false });

  const invoices = await Invoice.findAll({
    where: {
      [Op.or]: [
        { isDraft: false },
        { isDraft: null },
      ],
    },
    raw: true,
  });
  const existingEntries = await AccountTransaction.findAll({
    attributes: ["idempotencyKey"],
    raw: true,
  });
  const existingKeys = new Set(existingEntries.map((entry) => entry.idempotencyKey));
  const rows = [];

  for (const invoice of invoices) {
    const payments = groupPaymentsByAccount(parseBreakdown(invoice.paymentBreakdown));

    for (const payment of payments) {
      const incomeKey = `invoice:${invoice.id}:income:${payment.accountId}`;

      if (!existingKeys.has(incomeKey)) {
        rows.push({
          accountId: payment.accountId,
          type: "income",
          amount: payment.amount,
          balanceBefore: null,
          balanceAfter: null,
          description: `فاتورة #${invoice.invoiceNumber} - ${invoice.customerName || "عميل نقدي"}`,
          referenceType: "invoice",
          referenceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          entryKind: "invoice_payment",
          idempotencyKey: incomeKey,
          occurredAt: invoice.createdAt,
          metadata: {
            paymentMethods: payment.methods,
            backfilled: true,
          },
          createdAt: invoice.createdAt,
          updatedAt: invoice.updatedAt || invoice.createdAt,
        });
        existingKeys.add(incomeKey);
      }

      if (invoice.isVoided) {
        const reversalKey = `invoice:${invoice.id}:void:${payment.accountId}`;
        if (!existingKeys.has(reversalKey)) {
          rows.push({
            accountId: payment.accountId,
            type: "expense",
            amount: payment.amount,
            balanceBefore: null,
            balanceAfter: null,
            description: `استرجاع فاتورة #${invoice.invoiceNumber} - ${invoice.customerName || "عميل نقدي"}`,
            referenceType: "invoice",
            referenceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            entryKind: "invoice_reversal",
            idempotencyKey: reversalKey,
            occurredAt: invoice.updatedAt || invoice.createdAt,
            metadata: {
              paymentMethods: payment.methods,
              backfilled: true,
            },
            createdAt: invoice.updatedAt || invoice.createdAt,
            updatedAt: invoice.updatedAt || invoice.createdAt,
          });
          existingKeys.add(reversalKey);
        }
      }
    }
  }

  if (rows.length === 0) return 0;

  const sequelize = getDatabase();
  const transaction = await sequelize.transaction();
  try {
    await AccountTransaction.bulkCreate(rows, { transaction });
    await transaction.commit();
    return rows.length;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export default migrateAccountTransactions;
