import { Op } from "sequelize";
import { Customer } from "../models/Customer.js";
import { BaseService } from "./BaseService.js";
import { APIError } from "../ipc/utils/errorHandler.js";

class CustomerService extends BaseService {
  constructor() {
    super(Customer);
  }

  async getAll(options = {}) {
    const { skip = 0, limit = 10, search, sortBy = "createdAt", sortOrder = "desc", isActive } = options;

    const where = {};

    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { phone: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
      ];
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const order = [[sortBy, sortOrder.toUpperCase()]];

    return super.getAll({ where, order, skip, limit });
  }

  async getByPhone(phone, transaction = null) {
    return this.model.findOne({
      where: { phone },
      raw: true,
      ...(transaction ? { transaction } : {}),
    });
  }

  async getTop(limit = 10) {
    return this.model.findAll({
      where: { isActive: true },
      order: [["totalSpent", "DESC"]],
      limit,
      raw: true,
    });
  }

  async create(data, transaction = null) {
    const { phone } = data;
    const txOptions = transaction ? { transaction } : {};

    const existing = await this.model.findOne({ where: { phone }, ...txOptions });
    if (existing) {
      throw new APIError("Customer with this phone already exists", 400);
    }

    const customer = await this.model.create(
      {
        ...data,
        isActive: true,
        visitCount: 0,
        totalSpent: 0,
      },
      txOptions,
    );

    return customer.get({ plain: true });
  }

  async recordVisit(customerId, amount, visitChange = 1, transaction = null) {
    const txOptions = transaction ? { transaction } : {};
    const customer = await this.model.findByPk(customerId, txOptions);
    if (!customer) return null;

    // Use atomic increments to prevent race conditions
    await this.model.increment(
      {
        visitCount: visitChange,
        totalSpent: amount,
      },
      {
        where: { id: customerId },
        ...txOptions,
      },
    );

    // Only update lastVisit if it's a positive visit
    if (visitChange > 0) {
      await customer.update({ lastVisit: new Date() }, txOptions);
    }

    await customer.reload(txOptions);

    // FIX BUG-011: Prevent negative values
    if (customer.visitCount < 0 || customer.totalSpent < 0) {
      await customer.update({
        visitCount: Math.max(0, customer.visitCount),
        totalSpent: Math.max(0, customer.totalSpent)
      }, txOptions);
      await customer.reload(txOptions);
    }

    return customer.get({ plain: true });
  }

  async count(options = {}) {
    const { search, isActive } = options;
    const where = {};

    if (search) {
      where[Op.or] = [{ name: { [Op.like]: `%${search}%` } }, { phone: { [Op.like]: `%${search}%` } }];
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    return super.count(where);
  }

  async getUpcomingBirthdays(daysAhead = 7) {
    // Generate the specific mm-dd strings for the next `daysAhead` days
    const dates = [];
    for (let i = 0; i <= daysAhead; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      dates.push(`${mm}-${dd}`);
    }

    // In SQLite we can extract just the month and day to compare
    const sequelize = (await import('../config/database.js')).getDatabase();

    // We fetch all users who have a birthday in the generated mm-dd list
    const customers = await this.model.findAll({
      where: sequelize.where(
        sequelize.fn('strftime', '%m-%d', sequelize.col('dateOfBirth')),
        {
          [Op.in]: dates
        }
      )
    });

    return customers.map(c => {
      const plain = c.get({ plain: true });
      return { ...plain, _id: plain.id };
    });
  }
}

export const customerService = new CustomerService();
