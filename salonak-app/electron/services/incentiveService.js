import { Op } from 'sequelize';

// Lazy loading for models
let Incentive;

const loadModels = async () => {
  if (!Incentive) {
    const module = await import('../models/Incentive.js');
    Incentive = module.Incentive;
  }
};

class IncentiveService {
  async getByEmployee(employeeId, filters = {}) {
    await loadModels();
    
    const where = { employeeId };
    if (filters.month) {
      where.month = filters.month;
    }
    const records = await Incentive.findAll({ where, order: [['createdAt', 'DESC']] });
    return records.map(r => r.toJSON());
  }

  async getMonthlySummary(employeeId, month) {
    await loadModels();
    
    const incentives = await this.getByEmployee(employeeId, { month });
    
    let totalAmount = 0;
    const byType = {
      commitment: { count: 0, amount: 0 },
      'peak-days': { count: 0, amount: 0 },
      overtime: { count: 0, amount: 0 },
      other: { count: 0, amount: 0 }
    };

    incentives.forEach(i => {
      totalAmount += i.amount;
      const type = i.type || 'other';
      if (byType[type]) {
        byType[type].count++;
        byType[type].amount += i.amount;
      }
    });

    return {
      month,
      totalAmount,
      byType,
      incentives
    };
  }

  async createManual(employeeId, month, amount, type, description) {
    await loadModels();
    
    const incentive = await Incentive.create({
      employeeId,
      month,
      amount,
      type,
      description,
      isAutoCalculated: false
    });
    return incentive.toJSON();
  }

  async getAll(filters = {}) {
    await loadModels();
    
    const where = {};
    if (filters.month) {
      where.month = filters.month;
    }
    const records = await Incentive.findAll({ where, order: [['createdAt', 'DESC']] });
    return records.map(r => r.toJSON());
  }

  async delete(incentiveId) {
    await loadModels();
    
    const incentive = await Incentive.findByPk(incentiveId);
    if (incentive) {
      await incentive.destroy();
      return true;
    }
    return false;
  }

  async update(incentiveId, updates) {
    await loadModels();
    
    const incentive = await Incentive.findByPk(incentiveId);
    if (!incentive) throw new Error('الحافز غير موجود');
    
    await incentive.update({
      ...updates,
      isAutoCalculated: false
    });
    return incentive.toJSON();
  }
}

export default new IncentiveService();
