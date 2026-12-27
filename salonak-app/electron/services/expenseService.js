import { Op, Sequelize } from "sequelize";
import { Expense } from "../models/Expense.js";
import { Account } from "../models/Account.js";
import { BaseService } from "./BaseService.js";
import { APIError } from "../ipc/utils/errorHandler.js";

class ExpenseService extends BaseService {
  constructor() {
    super(Expense);
  }

  async getAll(options = {}) {
    const { skip = 0, limit = 10, startDate, endDate, category, minAmount, maxAmount } = options;

    const where = {};

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date[Op.gte] = new Date(startDate);
      if (endDate) where.date[Op.lt] = new Date(endDate);
    }

    if (category) where.category = category;

    if (minAmount !== undefined || maxAmount !== undefined) {
      where.amount = {};
      if (minAmount !== undefined) where.amount[Op.gte] = minAmount;
      if (maxAmount !== undefined) where.amount[Op.lte] = maxAmount;
    }

    return super.getAll({
      where,
      order: [["date", "DESC"]],
      skip,
      limit,
    });
  }

  _validateAmount(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new APIError("مبلغ المصروف لازم يكون أكبر من صفر", 400);
    }
    return amount;
  }

  /** Spending more than the account holds needs an explicit confirmation. */
  async _assertBalance(accountId, needed, allowOverdraft, transaction) {
    const account = await Account.findByPk(accountId, { transaction });
    if (!account) throw new APIError("الحساب المحدد غير موجود", 404);

    const balance = Number(account.balance) || 0;
    if (!allowOverdraft && needed > balance + 0.001) {
      throw new APIError(
        `رصيد الحساب "${account.name}" (${balance.toFixed(2)}) أقل من المبلغ المطلوب (${needed.toFixed(2)})`,
        "INSUFFICIENT_BALANCE",
      );
    }
  }

  async create(data) {
    const { allowOverdraft, ...values } = data;
    values.amount = this._validateAmount(values.amount);

    return this.model.sequelize.transaction(async (transaction) => {
      if (values.accountId) {
        await this._assertBalance(values.accountId, values.amount, allowOverdraft, transaction);
      }
      const expense = await this.model.create(values, { transaction });
      if (values.accountId) {
        await Account.decrement({ balance: values.amount }, { where: { id: values.accountId }, transaction });
      }
      return expense.get({ plain: true });
    });
  }

  async update(id, data) {
    const { allowOverdraft, ...values } = data;
    if (values.amount !== undefined) values.amount = this._validateAmount(values.amount);

    return this.model.sequelize.transaction(async (transaction) => {
      const expense = await this.model.findByPk(id, { transaction });
      if (!expense) throw new APIError("Expense not found", 404);

      const oldAmount = Number(expense.amount);
      const oldAccountId = expense.accountId;
      const newAmount = values.amount !== undefined ? values.amount : oldAmount;
      const newAccountId = values.accountId !== undefined ? values.accountId : oldAccountId;

      if (oldAccountId !== newAccountId || oldAmount !== newAmount) {
        // Give the old amount back first, so the balance check sees it.
        if (oldAccountId) {
          await Account.increment({ balance: oldAmount }, { where: { id: oldAccountId }, transaction });
        }
        if (newAccountId) {
          // Lowering an amount on the same account never needs confirmation.
          const lowering = newAccountId === oldAccountId && newAmount <= oldAmount;
          await this._assertBalance(newAccountId, newAmount, allowOverdraft || lowering, transaction);
          await Account.decrement({ balance: newAmount }, { where: { id: newAccountId }, transaction });
        }
      }

      await expense.update(values, { transaction });
      return expense.get({ plain: true });
    });
  }

  async delete(id) {
    const expense = await this.model.findByPk(id);
    if (!expense) throw new APIError("Expense not found", 404);

    if (expense.accountId) {
      // Revert expense amount using atomic increment
      await Account.increment({ balance: expense.amount }, { where: { id: expense.accountId } });
    }

    await expense.destroy();
    return true;
  }

  async getSummary(options = {}) {
    const { startDate, endDate } = options;
    const where = {};

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date[Op.gte] = new Date(startDate);
      if (endDate) where.date[Op.lt] = new Date(endDate);
    }

    const totalExpenses = (await this.model.sum("amount", { where })) || 0;
    const expenseCount = (await this.model.count({ where })) || 0;
    const averageExpense = expenseCount > 0 ? totalExpenses / expenseCount : 0;

    const byCategoryList = await this.model.findAll({
      where,
      attributes: ["category", [Sequelize.fn("SUM", Sequelize.col("amount")), "total"]],
      group: ["category"],
      raw: true,
    });

    const byCategory = {};
    byCategoryList.forEach((item) => {
      byCategory[item.category] = item.total;
    });

    return {
      totalExpenses,
      expenseCount,
      averageExpense,
      byCategory,
    };
  }

  async count(options = {}) {
    const { startDate, endDate, category } = options;
    const where = {};

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date[Op.gte] = new Date(startDate);
      if (endDate) where.date[Op.lt] = new Date(endDate);
    }
    if (category) where.category = category;

    return super.count(where);
  }
}

export const expenseService = new ExpenseService();
