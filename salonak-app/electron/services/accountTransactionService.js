import { Op } from "sequelize";
import { randomUUID } from "node:crypto";
import { Account } from "../models/Account.js";
import { AccountTransaction } from "../models/AccountTransaction.js";
import { APIError } from "../ipc/utils/errorHandler.js";
import { groupPaymentsByAccount, toInclusiveEndDate } from "../utils/accountTransaction.js";

class AccountTransactionService {
  async recordBalanceAdjustment({
    account,
    targetBalance,
    description,
    entryKind = "manual_adjustment",
    transaction,
  }) {
    if (!transaction) {
      throw new Error("Account ledger movements require a database transaction");
    }

    const normalizedTarget = Number(targetBalance);
    if (!Number.isFinite(normalizedTarget) || normalizedTarget < 0) {
      throw new APIError("Account balance must be a positive number or zero", 400);
    }

    const balanceBefore = Number(Number(account.balance || 0).toFixed(2));
    const balanceAfter = Number(normalizedTarget.toFixed(2));
    const difference = Number((balanceAfter - balanceBefore).toFixed(2));

    if (difference === 0) {
      return null;
    }

    const adjustmentId = randomUUID();
    const type = difference > 0 ? "income" : "expense";
    const amount = Math.abs(difference);

    await account.update({ balance: balanceAfter }, { transaction });

    return AccountTransaction.create(
      {
        accountId: account.id,
        type,
        amount,
        balanceBefore,
        balanceAfter,
        description: description || `تسوية رصيد الحساب من ${balanceBefore} إلى ${balanceAfter}`,
        referenceType: "account",
        referenceId: account.id,
        entryKind,
        idempotencyKey: `account:${account.id}:adjustment:${adjustmentId}`,
        occurredAt: new Date(),
        metadata: {
          adjustmentId,
          difference,
        },
      },
      { transaction },
    );
  }

  async _recordInvoiceMovements({
    invoice,
    paymentBreakdown,
    type,
    entryKind,
    description,
    idempotencyPrefix,
    transaction,
  }) {
    if (!transaction) {
      throw new Error("Account ledger movements require a database transaction");
    }

    const payments = groupPaymentsByAccount(paymentBreakdown);
    const entries = [];

    for (const payment of payments) {
      const idempotencyKey = `${idempotencyPrefix}:${payment.accountId}`;
      const existing = await AccountTransaction.findOne({
        where: { idempotencyKey },
        transaction,
      });

      // Makes retries safe without applying the balance change twice.
      if (existing) {
        entries.push(existing);
        continue;
      }

      const account = await Account.findByPk(payment.accountId, { transaction });
      if (!account) {
        throw new APIError(`Account ${payment.accountId} not found`, 404);
      }

      const balanceBefore = Number(account.balance) || 0;
      const delta = type === "income" ? payment.amount : -payment.amount;
      const balanceAfter = Number((balanceBefore + delta).toFixed(2));

      await account.update({ balance: balanceAfter }, { transaction });

      const entry = await AccountTransaction.create(
        {
          accountId: payment.accountId,
          type,
          amount: payment.amount,
          balanceBefore,
          balanceAfter,
          description,
          referenceType: "invoice",
          referenceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          entryKind,
          idempotencyKey,
          occurredAt: new Date(),
          metadata: {
            paymentMethods: payment.methods,
          },
        },
        { transaction },
      );

      entries.push(entry);
    }

    return entries;
  }

  recordInvoiceIncome(invoice, paymentBreakdown, transaction, idempotencyPrefix) {
    return this._recordInvoiceMovements({
      invoice,
      paymentBreakdown,
      type: "income",
      entryKind: "invoice_payment",
      description: `فاتورة #${invoice.invoiceNumber} - ${invoice.customerName || "عميل نقدي"}`,
      idempotencyPrefix,
      transaction,
    });
  }

  recordInvoiceReversal(invoice, paymentBreakdown, transaction, idempotencyPrefix) {
    return this._recordInvoiceMovements({
      invoice,
      paymentBreakdown,
      type: "expense",
      entryKind: "invoice_reversal",
      description: `استرجاع فاتورة #${invoice.invoiceNumber} - ${invoice.customerName || "عميل نقدي"}`,
      idempotencyPrefix,
      transaction,
    });
  }

  async getByAccount(accountId, filters = {}) {
    const where = { accountId };

    if (filters.startDate || filters.endDate) {
      where.occurredAt = {};
      if (filters.startDate) {
        where.occurredAt[Op.gte] = new Date(filters.startDate);
      }
      if (filters.endDate) {
        where.occurredAt[Op.lte] = toInclusiveEndDate(filters.endDate);
      }
    }

    return AccountTransaction.findAll({
      where,
      order: [["occurredAt", "DESC"]],
      raw: true,
    });
  }

  async updateInvoiceDate(invoiceId, occurredAt, transaction = null) {
    const options = {
      where: {
        referenceType: "invoice",
        referenceId: invoiceId,
        entryKind: "invoice_payment",
      },
    };
    if (transaction) options.transaction = transaction;

    await AccountTransaction.update({ occurredAt }, options);
  }
}

export const accountTransactionService = new AccountTransactionService();
export default accountTransactionService;
