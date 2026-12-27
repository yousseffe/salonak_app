
import { SalaryAdjustment } from '../models/SalaryAdjustment.js';
import { Op } from 'sequelize';

export class SalaryAdjustmentService {
  
  static async create(data) {
    try {
        const adjustment = await SalaryAdjustment.create(data);
        return adjustment;
    } catch (error) {
        console.error("Error creating salary adjustment:", error);
        throw error;
    }
  }

  static async getByEmployeeAndDate(employeeId, date) {
    // Exact date
    return await SalaryAdjustment.findAll({
        where: {
            employeeId,
            date
        }
    });
  }

  static async getByEmployeeAndRange(employeeId, startDate, endDate) {
      return await SalaryAdjustment.findAll({
          where: {
              employeeId,
              date: {
                  [Op.between]: [startDate, endDate]
              }
          }
      });
  }

  static async delete(id) {
      return await SalaryAdjustment.destroy({ where: { id } });
  }

  static async update(id, data) {
    const adj = await SalaryAdjustment.findByPk(id);
    if (!adj) throw new Error("Adjustment not found");
    return await adj.update(data);
  }
}

export default SalaryAdjustmentService;
