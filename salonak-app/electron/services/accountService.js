import { Account } from '../models/Account.js';
import { BaseService } from './BaseService.js';
import { accountTransactionService } from './accountTransactionService.js';
import { toInclusiveEndDate } from '../utils/accountTransaction.js';
import { getDatabase } from '../config/database.js';
import { APIError } from '../ipc/utils/errorHandler.js';

class AccountService extends BaseService {
  constructor() {
    super(Account);
  }

  async getAll() {
    return this.model.findAll({
      order: [['name', 'ASC']],
      raw: true
    });
  }

  async create(data) {
    const balance = data.balance === undefined ? 0 : Number(data.balance);
    if (!Number.isFinite(balance) || balance < 0) {
      throw new APIError('Account balance must be a positive number or zero', 400);
    }

    return super.create({ ...data, balance: Number(balance.toFixed(2)) });
  }

  async updateWithBalanceAdjustment(id, data = {}) {
    const database = getDatabase();

    return database.transaction(async (transaction) => {
      const account = await this.model.findByPk(id, { transaction });
      if (!account) {
        throw new APIError('Account not found', 404);
      }

      const { balance, adjustmentReason, ...accountUpdates } = data;

      // Saving other fields of an overdrawn account sends its balance back unchanged.
      if (balance !== undefined && Number(balance) !== Number(account.balance)) {
        const targetBalance = Number(balance);
        if (!Number.isFinite(targetBalance) || targetBalance < 0) {
          throw new APIError('Account balance must be a positive number or zero', 400);
        }

        await accountTransactionService.recordBalanceAdjustment({
          account,
          targetBalance,
          description: adjustmentReason,
          entryKind: targetBalance === 0 ? 'balance_reset' : 'manual_adjustment',
          transaction,
        });
      }

      if (Object.keys(accountUpdates).length > 0) {
        await account.update(accountUpdates, { transaction });
      }

      return account.get({ plain: true });
    });
  }

  async getTransactions(accountId, filters = {}) {
    const { startDate, endDate } = filters;
    const { Expense } = await import('../models/Expense.js');
    const { Op } = await import('sequelize');

    try {
      // Invoice and manual balance movements are read from the persisted ledger.
      // Expenses remain sourced from Expense until their own ledger migration is introduced.
      const ledgerMovements = await accountTransactionService.getByAccount(accountId, filters);

      // Fetch expenses for this account.
      const expenseWhere = { accountId };
      if (startDate || endDate) {
        expenseWhere.date = {};
        if (startDate) expenseWhere.date[Op.gte] = new Date(startDate);
        if (endDate) expenseWhere.date[Op.lte] = toInclusiveEndDate(endDate);
      }

      const expenses = await Expense.findAll({
        where: expenseWhere,
        order: [['date', 'DESC']],
        raw: true
      });

      const transactions = ledgerMovements.map((movement) => ({
        id: movement.id,
        type: movement.type,
        accountId: movement.accountId,
        amount: Number(movement.amount),
        balanceBefore: movement.balanceBefore === null ? undefined : Number(movement.balanceBefore),
        balanceAfter: movement.balanceAfter === null ? undefined : Number(movement.balanceAfter),
        description: movement.description,
        date: movement.occurredAt,
        createdAt: movement.occurredAt,
        invoiceNumber: movement.invoiceNumber,
        reference: {
          type: movement.referenceType,
          id: movement.referenceId
        }
      }));

      // Add expenses
      for (const expense of expenses) {
        transactions.push({
          id: expense.id,
          type: 'expense',
          accountId,
          amount: expense.amount,
          description: `سحب/مصروف: ${expense.description}`,
          date: expense.date,
          createdAt: expense.createdAt || expense.date,
          reference: {
            type: 'expense',
            id: expense.id
          }
        });
      }

      // Sort by date desc
      return transactions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } catch (error) {
      console.error('[AccountService] Error in getTransactions:', error);
      throw error;
    }
  }
}

export const accountService = new AccountService();
