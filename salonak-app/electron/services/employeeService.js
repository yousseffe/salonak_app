import BaseService from './BaseService.js';
import { Employee } from '../models/Employee.js';
import { CommissionLog } from '../models/CommissionLog.js';
import { Op } from 'sequelize';
import commissionService from './commissionService.js';

class EmployeeService extends BaseService {
  constructor() {
    super(Employee);
  }

  async create(data) {
    const employee = await this.model.create(data);
    return employee.get({ plain: true });
  }

  async update(id, data) {
    const employee = await this.model.findByPk(id);
    if (!employee) throw new Error('Employee not found');
    await employee.update(data);
    return employee.get({ plain: true });
  }

  async softDelete(id) {
    const employee = await this.model.findByPk(id);
    if (!employee) throw new Error('Employee not found');
    return await employee.update({ isActive: false });
  }

  async getActive() {
    const employees = await this.model.findAll({
      where: { isActive: true },
      order: [['name', 'ASC']]
    });
    return employees.map(e => e.get({ plain: true }));
  }

  async getPerformanceStats(employeeId, startDate, endDate) {
    // ── Date range ──────────────────────────────────────────────
    const start = startDate ? new Date(startDate) : new Date();
    start.setHours(0, 0, 0, 0);

    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    console.log('=== PERFORMANCE STATS DEBUG ===');
    console.log('Employee ID:', employeeId);
    console.log('Date Range:', { start, end });

    // ── Fetch CommissionLogs for the period ─────────────────────
    const logs = await CommissionLog.findAll({
      where: {
        employeeId,
        periodDate: { [Op.between]: [start, end] }
      },
      order: [['createdAt', 'DESC']]
    });

    console.log('Commission Logs Found:', logs.length);
    if (logs.length > 0) {
      console.log('First Log Sample:', logs[0].get({ plain: true }));
    }

    // ── Get employee salary type ─────────────────────────────────
    const empSettings = await commissionService.getEmployeeCommissionSettings(employeeId);
    const isSalaryPlusCommission = empSettings.salaryType === 'salary_plus_commission';
    const baseSalary = Number(empSettings.fixedSalary) || 0;

    // ── Calculate totals ─────────────────────────────────────────
    const totalServices = logs.length;
    const totalSales = logs.reduce((sum, log) => sum + (Number(log.itemPrice) || 0), 0);

    let totalCommission = 0;

    if (isSalaryPlusCommission) {
      // ============================================================
      // SALARY + COMMISSION LOGIC
      // ─────────────────────────────────────────────────────────────
      // Step 1: Calculate surplus above base salary
      //   CommissionBase = max(0, totalSales - baseSalary)
      //
      // Step 2: Each log item gets a proportional share of the surplus
      //   itemShare = (itemPrice / totalSales) × CommissionBase
      //
      // Step 3: Apply that item's commission rate to its share
      //   itemCommission = itemShare × rate%
      //
      // Example:
      //   baseSalary = 5000, totalSales = 6000, rate = 10%
      //   CommissionBase = 1000
      //   itemCommission = 1000 × 10% = 100
      //   totalDue = 5000 + 100 = 5100
      // ============================================================
      const commissionBase = Math.max(0, totalSales - baseSalary);

      console.log(`[salary+commission] baseSalary=${baseSalary}, totalSales=${totalSales}, commissionBase=${commissionBase}`);

      if (commissionBase > 0 && totalSales > 0) {
        for (const log of logs) {
          const itemPrice = Number(log.itemPrice) || 0;
          const proportion = itemPrice / totalSales;
          const itemCommissionBase = commissionBase * proportion;

          const commission = commissionService.calculateCommissionAmount({
            itemType: log.itemType,
            itemPrice: itemCommissionBase,
            commissionType: log.commissionType || 'percentage',
            commissionValue: Number(log.commissionValue) || 0,
          });

          totalCommission += commission;
        }
      }

      totalCommission = Math.round((totalCommission + Number.EPSILON) * 100) / 100;
      console.log(`[salary+commission] totalCommission=${totalCommission}, totalDue=${baseSalary + totalCommission}`);

    } else {
      // commission_only or salary_only — sum directly from logs
      totalCommission = logs.reduce((sum, log) => sum + (Number(log.commissionAmount) || 0), 0);
    }

    // ── Map to front-end format ──────────────────────────────────
    const executions = logs.map(log => {
      const plain = log.get({ plain: true });

      // For salary+commission, recalculate displayed commissionAmount per item
      let displayedCommission = Number(plain.commissionAmount) || 0;
      if (isSalaryPlusCommission) {
        const commissionBase = Math.max(0, totalSales - baseSalary);
        if (commissionBase > 0 && totalSales > 0) {
          const proportion = (Number(plain.itemPrice) || 0) / totalSales;
          const itemCommissionBase = commissionBase * proportion;
          displayedCommission = commissionService.calculateCommissionAmount({
            itemType: plain.itemType,
            itemPrice: itemCommissionBase,
            commissionType: plain.commissionType || 'percentage',
            commissionValue: Number(plain.commissionValue) || 0,
          });
        } else {
          displayedCommission = 0;
        }
      }

      return {
        id: plain.id,
        date: plain.createdAt,
        serviceName: plain.itemName,
        servicePrice: plain.itemPrice,
        commissionAmount: displayedCommission,
        itemType: plain.itemType,
        ...plain,
        // Override commissionAmount with the recalculated value
        commissionAmount: displayedCommission,
      };
    });

    const result = {
      overview: {
        totalServices,
        totalSales,
        totalCommission,
        baseSalary: isSalaryPlusCommission ? baseSalary : 0,
        commissionBase: isSalaryPlusCommission ? Math.max(0, totalSales - baseSalary) : null,
        totalDue: isSalaryPlusCommission ? baseSalary + totalCommission : totalCommission,
        salaryType: empSettings.salaryType,
        dateRange: { start, end }
      },
      executions
    };

    console.log('Result Overview:', result.overview);
    console.log('=== END DEBUG ===');

    return result;
  }
}

export const employeeService = new EmployeeService();
export default employeeService;

