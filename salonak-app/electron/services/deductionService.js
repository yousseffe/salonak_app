import { Op } from 'sequelize';

// Lazy loading for models
let Deduction;

const loadModels = async () => {
  if (!Deduction) {
    const module = await import('../models/Deduction.js');
    Deduction = module.Deduction;
  }
};

class DeductionService {
  async getByEmployee(employeeId, filters = {}) {
    await loadModels();
    
    const where = { employeeId };
    
    if (filters.startDate && filters.endDate) {
      where.date = { [Op.between]: [filters.startDate, filters.endDate] };
    }
    
    if (filters.month) { // YYYY-MM
      // FIX BUG-026: Op.startsWith is not standard in SQLite, use Op.like instead
      where.date = { [Op.like]: `${filters.month}%` };
    }

    const records = await Deduction.findAll({ where, order: [['date', 'DESC']] });
    return records.map(r => r.toJSON());
  }

  async getMonthlySummary(employeeId, month) {
    await loadModels();
    
    const deductions = await this.getByEmployee(employeeId, { month });
    
    let totalAmount = 0;
    let totalLateMinutes = 0;
    
    const byType = {
      late: { count: 0, amount: 0 },
      absent: { count: 0, amount: 0 },
      'peak-absent': { count: 0, amount: 0 },
      'half-day': { count: 0, amount: 0 },
      other: { count: 0, amount: 0 }
    };

    deductions.forEach(d => {
      totalAmount += d.amount;
      if (d.lateMinutes) totalLateMinutes += d.lateMinutes;
      
      const type = d.type || 'other';
      if (byType[type]) {
        byType[type].count++;
        byType[type].amount += d.amount;
      }
    });

    return {
      month,
      totalAmount,
      totalLateMinutes,
      byType,
      deductions
    };
  }

  async createManual(employeeId, date, amount, reason, type = 'other', accountId = null) {
    await loadModels();
    
    // Create an Expense record to deduct from the system's cash/account
    if (type === 'withdrawal' && accountId) {
      const { Employee } = await import('../models/Employee.js');
      const { Account } = await import('../models/Account.js');
      const employee = await Employee.findByPk(employeeId);
      
      // التحقق من رصيد الحساب قبل السحب
      const account = await Account.findByPk(accountId);
      if (!account) {
        throw new Error('الحساب المحدد غير موجود');
      }
      
      const withdrawalAmount = parseFloat(amount);
      if (account.balance < withdrawalAmount) {
        throw new Error(`رصيد الحساب غير كافي. الرصيد الحالي: ${account.balance.toFixed(2)} ج.م — المطلوب: ${withdrawalAmount.toFixed(2)} ج.م`);
      }
      
      const { expenseService } = await import('./expenseService.js');
      await expenseService.create({
        description: reason || `سحب نقدية - ${employee?.name || 'موظف'}`,
        amount: withdrawalAmount,
        category: 'salary',
        date: new Date(date),
        accountId: accountId
      });
    }

    const deduction = await Deduction.create({
      employeeId,
      date,
      amount,
      reason,
      type,
      isAutoCalculated: false
    });
    return deduction.toJSON();
  }

  async getAll(filters = {}) {
    await loadModels();
    
    const where = {};
    if (filters.month) {
      // FIX BUG-026: Op.startsWith is not standard in SQLite, use Op.like instead
      where.date = { [Op.like]: `${filters.month}%` };
    }
    const records = await Deduction.findAll({ where, order: [['date', 'DESC']] });
    return records.map(r => r.toJSON());
  }

  async delete(deductionId) {
    await loadModels();
    
    const deduction = await Deduction.findByPk(deductionId);
    if (deduction) {
      await deduction.destroy();
      return true;
    }
    return false;
  }

  async update(deductionId, updates) {
    await loadModels();
    
    const deduction = await Deduction.findByPk(deductionId);
    if (!deduction) throw new Error('الخصم غير موجود');
    
    await deduction.update({
      ...updates,
      isAutoCalculated: false // بمجرد التعديل اليدوي، يتوقف عن كونه تلقائياً حتى لا يحذف في تحديث الحضور
    });
    return deduction.toJSON();
  }
}

export default new DeductionService();
