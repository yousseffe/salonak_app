import { toLocalDateString } from '../utils/localDate.js';
import { BonusRule } from '../models/BonusRule.js';
import { CommissionLog } from '../models/CommissionLog.js';
import { Employee } from '../models/Employee.js';
import { Op } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

class BonusService {

  _parseEmployeeIds(value) {
    if (Array.isArray(value)) return value;
    if (value == null) return [];

    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        return [value];
      }
    }

    return [value];
  }

  _resolveLegacyEmployeeIds(storedIds, availableEmployeeIds) {
    return this._parseEmployeeIds(storedIds).map((storedId) => {
      const exactMatch = availableEmployeeIds.find((id) => id === String(storedId));
      if (exactMatch) return exactMatch;

      const legacyNumber = typeof storedId === 'number'
        ? storedId
        : /^\d+$/.test(String(storedId))
          ? Number(storedId)
          : null;
      if (legacyNumber === null) return storedId;

      // Older UI versions called parseInt(UUID) before saving a rule. Recover
      // the original UUID only when the match is unambiguous.
      const matches = availableEmployeeIds.filter(
        (employeeId) => Number.parseInt(employeeId, 10) === legacyNumber,
      );

      return matches.length === 1 ? matches[0] : storedId;
    });
  }

  async _repairLegacyRuleEmployeeIds(rules) {
    const employees = await Employee.findAll({ attributes: ['id'], raw: true });
    const availableEmployeeIds = employees.map((employee) => String(employee.id));

    await Promise.all(rules.map(async (rule) => {
      if (rule.scope !== 'specific') return;

      const originalIds = this._parseEmployeeIds(rule.employeeIds);
      const resolvedIds = this._resolveLegacyEmployeeIds(originalIds, availableEmployeeIds);

      if (JSON.stringify(originalIds) !== JSON.stringify(resolvedIds)) {
        await rule.update({ employeeIds: resolvedIds });
      }
    }));

    return rules;
  }
  
  // --- Rule Management ---

  async createRule(data) {
    try {
      return await BonusRule.create(data);
    } catch (error) {
      console.error('Error creating bonus rule:', error);
      throw error;
    }
  }

  async updateRule(id, data) {
    try {
      const rule = await BonusRule.findByPk(id);
      if (!rule) throw new Error('Rule not found');
      return await rule.update(data);
    } catch (error) {
      console.error('Error updating bonus rule:', error);
      throw error;
    }
  }

  async deleteRule(id) {
    try {
      const rule = await BonusRule.findByPk(id);
      if (!rule) throw new Error('Rule not found');
      // Soft delete or Hard delete? Hard delete for now as it's configuration
      return await rule.destroy();
    } catch (error) {
      console.error('Error deleting bonus rule:', error);
      throw error;
    }
  }

  async getRules() {
    const rules = await BonusRule.findAll();
    return await this._repairLegacyRuleEmployeeIds(rules);
  }

  async getRule(id) {
    const rule = await BonusRule.findByPk(id);
    if (!rule) return null;

    await this._repairLegacyRuleEmployeeIds([rule]);
    return rule;
  }

  // --- Calculation Logic ---

  /**
   * Calculate earned bonuses for an employee within a date range
   */
  async calculateEmployeeBonuses(employeeId, startDate, endDate) {
    try {
      // 1. Fetch active rules applicable to this employee
      const allRules = (await this.getRules()).filter(rule => rule.isActive);
      const applicableRules = allRules.filter(rule => {
        if (rule.scope === 'all') return true;
        const ids = rule.employeeIds || [];
        return ids.includes(parseInt(employeeId)) || ids.includes(String(employeeId)); // robustness
      });

      if (applicableRules.length === 0) return [];

      // 2. Fetch Sales Data grouped by Date
      // Calculate query end date (next day) to include potential time components
      const queryEndDate = new Date(endDate);
      queryEndDate.setDate(queryEndDate.getDate() + 1);
      const queryEndDateStr = toLocalDateString(queryEndDate);

      // Fetch ALL logs without grouping first, to handle date truncation manually
      const salesLogs = await CommissionLog.findAll({
        where: {
          employeeId,
          periodDate: {
            [Op.gte]: startDate,
            [Op.lt]: queryEndDateStr,
          }
        },
        attributes: [
          'periodDate',
          'itemPrice'
        ],
        raw: true
      });

      // Manually aggregate sales by date (YYYY-MM-DD)
      // This handles both '2023-01-01' and '2023-01-01T15:00:00' correctly.
      const salesMap = {};
      salesLogs.forEach(log => {
        let dateKey = log.periodDate;
        // Normalize to YYYY-MM-DD
        if (dateKey instanceof Date) {
           dateKey = toLocalDateString(dateKey);
        } else if (typeof dateKey === 'string' && dateKey.includes('T')) {
           dateKey = dateKey.split('T')[0]; 
        }
        
        salesMap[dateKey] = (salesMap[dateKey] || 0) + (log.itemPrice || 0);
      });

      const bonuses = [];

      for (const rule of applicableRules) {
        let earnedCount = 0;
        let earnedAmount = 0;
        let details = [];

        if (rule.period === 'daily') {
          // Check each day in the range
          // FIX BUG-024: Parse dates as local, not UTC
          const start = new Date(startDate + 'T00:00:00');
          const end = new Date(endDate + 'T00:00:00');
          
          for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            // FIX BUG-024: Format date as local YYYY-MM-DD
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            const dateStr = `${year}-${month}-${day}`;
            const daysSales = salesMap[dateStr] || 0;
            
            if (daysSales >= rule.targetAmount) {
              earnedCount++;
              earnedAmount += rule.rewardAmount;
              details.push({ date: dateStr, sales: daysSales, target: rule.targetAmount });
            }
          }
        } 
        else if (rule.period === 'monthly' || rule.period === 'weekly') {
          // Aggregate for the requested period range
          // Assuming the range passed IS the period we are interested in.
          let totalRangeSales = 0;
          Object.values(salesMap).forEach(amount => totalRangeSales += amount);

          if (totalRangeSales >= rule.targetAmount) {
            earnedCount = 1;
            earnedAmount = rule.rewardAmount;
            details.push({ period: 'Range Total', sales: totalRangeSales, target: rule.targetAmount });
          }
        }

        if (earnedCount > 0) {
          bonuses.push({
            ruleId: rule.id,
            ruleName: rule.name,
            period: rule.period,
            count: earnedCount,
            totalReward: earnedAmount,
            details
          });
        }
      }

      return bonuses;

    } catch (error) {
      console.error('Error calculating bonuses:', error);
      return [];
    }
  }
}

export default new BonusService();
