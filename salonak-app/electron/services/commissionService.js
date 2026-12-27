/**
 * Commission Service
 * 
 * نظام المرتبات والعمولات المتقدم
 * 
 * قواعد الحساب:
 * 1. عمولة فقط (commission_only):
 *    - BaseSalary = 0
 *    - Commission = Σ (ServicePrice × CommissionRate) لكل خدمة
 * 
 * 2. مرتب ثابت فقط (salary_only):
 *    - CommissionRate = 0%
 *    - إجمالي القبض = BaseSalary
 * 
 * 3. مرتب + عمولة (salary_plus_commission):
 *    - يتم حساب إجمالي الشغل
 *    - يتم خصم المرتب الأساسي
 *    - CommissionBase = max(0, TotalWork − BaseSalary)
 *    - العمولة تُحسب فقط على الفرق
 *    - إذا كان TotalWork ≤ BaseSalary → Commission = 0
 * 
 * قواعد النظام:
 * ✔ لا توجد أي قيم افتراضية
 * ✔ أي قيمة غير موجودة = 0
 * ✔ لا توجد عمولة سالبة
 * ✔ لا تُحسب عمولة بدون ربط خدمة
 */

import { Employee } from '../models/Employee.js';
import { EmployeeServiceCommission } from '../models/EmployeeServiceCommission.js';
import { EmployeeProductCommission } from '../models/EmployeeProductCommission.js';
import { CommissionLog } from '../models/CommissionLog.js';
import { Service } from '../models/Service.js';
import { Product } from '../models/Product.js';
import { Op } from 'sequelize';

// Define Associations required for queries
if (!EmployeeServiceCommission.associations.service) {
  EmployeeServiceCommission.belongsTo(Service, { foreignKey: 'serviceId', as: 'service' });
}

if (!EmployeeProductCommission.associations.product) {
  EmployeeProductCommission.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
}

if (!CommissionLog.associations.employee) {
  CommissionLog.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
}

class CommissionService {
  /**
   * الحصول على إعدادات العمولة للموظف
   * @param {string} employeeId - معرف الموظف
   * @returns {Promise<Object>} إعدادات العمولة
   */
  async getEmployeeCommissionSettings(employeeId) {
    try {
      const employee = await Employee.findByPk(employeeId);

      if (!employee) {
        throw new Error('Employee not found');
      }

      // تحديد نوع المرتب (النظام الجديد أو القديم للتوافق)
      let salaryType = employee.salaryType;

      if (!salaryType) {
        // تحويل من النظام القديم إلى الجديد
        if (employee.type === 'salary') {
          salaryType = 'salary_only';
        } else if (employee.type === 'commission') {
          salaryType = 'commission_only';
        } else if (employee.type === 'both') {
          salaryType = 'salary_plus_commission';
        } else {
          salaryType = 'commission_only';
        }
      }

      return {
        employeeId: employee.id,
        employeeName: employee.name,
        salaryType,
        fixedSalary: employee.fixedSalary || 0,
        salaryPeriod: employee.salaryPeriod || employee.commissionPeriod || 'monthly',
        // Legacy fields for backward compatibility
        defaultCommissionType: employee.defaultCommissionType || employee.commissionType || 'percentage',
        defaultCommissionValue: employee.defaultCommissionValue || employee.commissionValue || 0,
        defaultProductCommission: employee.defaultProductCommission || 0,
        deductionFullDayValue: employee.deductionFullDayValue || 0,
        deductionHalfDayValue: employee.deductionHalfDayValue || 0,
      };
    } catch (error) {
      console.error('Error getting employee commission settings:', error);
      throw error;
    }
  }

  /**
   * الحصول على عمولة خدمة معينة لموظف
   * 
   * قاعدة: إذا لم يوجد ربط للخدمة، العمولة = 0
   * 
   * @param {string} employeeId - معرف الموظف
   * @param {string} serviceId - معرف الخدمة
   * @returns {Promise<Object>} إعدادات العمولة للخدمة
   */
  async getServiceCommission(employeeId, serviceId) {
    try {
      console.log(`[getServiceCommission] employeeId: ${employeeId}, serviceId: ${serviceId}`);

      // إذا لم يكن هناك معرف خدمة، العمولة = 0
      if (!serviceId) {
        console.log(`[getServiceCommission] No serviceId - returning 0 commission`);
        return {
          commissionType: 'percentage',
          commissionValue: 0,
          isCustom: false,
        };
      }

      // البحث عن ربط الموظف بالخدمة
      const customCommission = await EmployeeServiceCommission.findOne({
        where: {
          employeeId,
          serviceId,
          isActive: true,
        },
      });

      if (customCommission) {
        const result = {
          commissionType: customCommission.commissionType,
          commissionValue: customCommission.commissionValue,
          isCustom: true,
        };
        console.log(`[getServiceCommission] ✅ Found commission link:`, result);
        return result;
      }

      console.log(`[getServiceCommission] ❌ No commission link found - returning 0`);

      // قاعدة جديدة: لا توجد عمولة بدون ربط
      // نتحقق من النظام القديم للتوافق العكسي فقط
      const employee = await Employee.findByPk(employeeId);

      if (!employee) {
        throw new Error('Employee not found');
      }

      // Legacy fallback: استخدام القيم القديمة إذا موجودة
      if (employee.defaultCommissionValue && employee.defaultCommissionValue > 0) {
        console.log(`[getServiceCommission] Using legacy default: ${employee.defaultCommissionValue}`);
        return {
          commissionType: employee.defaultCommissionType || 'percentage',
          commissionValue: employee.defaultCommissionValue,
          isCustom: false,
        };
      }

      // Fallback to legacy fields
      if (employee.commissionValue && employee.commissionValue > 0) {
        console.log(`[getServiceCommission] Using legacy commission: ${employee.commissionValue}`);
        return {
          commissionType: employee.commissionType || 'percentage',
          commissionValue: employee.commissionValue,
          isCustom: false,
        };
      }

      // لا توجد عمولة
      return {
        commissionType: 'percentage',
        commissionValue: 0,
        isCustom: false,
      };
    } catch (error) {
      console.error('[getServiceCommission] ERROR:', error);
      throw error;
    }
  }

  /**
   * الحصول على عمولة منتج لموظف
   * @param {string} employeeId - معرف الموظف
   * @param {string} productId - معرف المنتج (اختياري)
   * @returns {Promise<Object>} إعدادات عمولة المنتج
   */
  async getProductCommission(employeeId, productId = null) {
    try {
      // البحث عن عمولة مخصصة للمنتج
      if (productId) {
        const customCommission = await EmployeeProductCommission.findOne({
          where: {
            employeeId,
            productId,
            isActive: true,
          },
        });

        if (customCommission) {
          return {
            commissionType: customCommission.commissionType,
            commissionValue: customCommission.commissionValue,
            isCustom: true,
          };
        }
      }

      // البحث عن عمولة افتراضية للمنتجات
      const defaultCommission = await EmployeeProductCommission.findOne({
        where: {
          employeeId,
          productId: null,
          isDefault: true,
          isActive: true,
        },
      });

      if (defaultCommission) {
        return {
          commissionType: defaultCommission.commissionType,
          commissionValue: defaultCommission.commissionValue,
          isCustom: false,
        };
      }

      // الرجوع لقيمة الموظف الافتراضية
      const employee = await Employee.findByPk(employeeId);

      if (!employee) {
        throw new Error('Employee not found');
      }

      return {
        commissionType: 'fixed',
        commissionValue: employee.defaultProductCommission || 0,
        isCustom: false,
      };
    } catch (error) {
      console.error('Error getting product commission:', error);
      throw error;
    }
  }

  /**
   * حساب مبلغ العمولة
   * 
   * Commission = ServicePrice × CommissionRate (percentage)
   * أو = CommissionValue (fixed)
   * 
   * @param {Object} params - معاملات الحساب
   * @returns {number} مبلغ العمولة المحسوب
   */
  calculateCommissionAmount({ itemType, itemPrice, commissionType, commissionValue }) {
    let amount = 0;
    const price = Number(itemPrice) || 0;
    const value = Number(commissionValue) || 0;

    if (commissionType === 'percentage') {
      amount = (price * value) / 100;
    } else {
      // Fixed commission
      amount = value;
    }

    // لا توجد عمولة سالبة
    amount = Math.max(0, amount);

    // تقريب دقيق لرقمين عشريين
    return Math.round((amount + Number.EPSILON) * 100) / 100;
  }

  /**
   * حساب العمولة للموظف من نوع "مرتب + عمولة"
   * 
   * ========== المعادلة الصحيحة ==========
   * 
   * مثال: مرتب أساسي = 5000 جنيه
   *        إجمالي الخدمات في الشهر = 6000 جنيه
   *        نسبة العمولة = 10%
   * 
   *   CommissionBase = 6000 - 5000 = 1000
   *   Commission     = 1000 × 10% = 100
   *   إجمالي القبض  = 5000 + 100 = 5100
   * 
   * ✔ لو TotalWork ≤ BaseSalary → Commission = 0 والموظف ياخد المرتب فقط
   * ✔ العمولة بتُحسب على الفائض الإجمالي وليس على كل فاتورة لوحدها
   * 
   * @param {string} employeeId  - معرف الموظف
   * @param {number} totalWork   - إجمالي قيمة الشغل في الفترة
   * @param {Array}  workItems   - قائمة الخدمات { name, price, commissionType, commissionValue }
   * @returns {Object} تفاصيل حساب العمولة
   */
  async calculateSalaryPlusCommission(employeeId, totalWork, workItems = []) {
    const settings = await this.getEmployeeCommissionSettings(employeeId);

    if (settings.salaryType !== 'salary_plus_commission') {
      throw new Error('Employee is not of type salary_plus_commission');
    }

    const baseSalary = Number(settings.fixedSalary) || 0;

    // ─── الخطوة 1: حساب الفائض فوق المرتب ───────────────────────
    // CommissionBase = max(0, TotalWork − BaseSalary)
    const commissionBase = Math.max(0, totalWork - baseSalary);

    if (commissionBase <= 0 || totalWork <= 0) {
      return {
        baseSalary,
        totalWork,
        commissionBase: 0,
        totalCommission: 0,
        totalDue: baseSalary,
        breakdown: workItems.map(item => ({
          ...item,
          commissionBase: 0,
          commission: 0,
        })),
        note: `إجمالي الشغل (${totalWork}) لم يتجاوز المرتب الأساسي (${baseSalary})`,
      };
    }

    // ─── الخطوة 2: توزيع الفائض نسبياً على كل خدمة ────────────────
    // كل خدمة تاخد من الفائض بنسبة ما تمثله من الإجمالي
    // ثم بنطبق عليها نسبة العمولة الخاصة بها
    const breakdown = [];
    let totalCommission = 0;

    for (const item of workItems) {
      const itemPrice = Number(item.price) || 0;

      // نسبة هذا البند من إجمالي الشغل
      const itemProportion = totalWork > 0 ? itemPrice / totalWork : 0;

      // حصة هذا البند من الفائض
      const itemCommissionBase = commissionBase * itemProportion;

      // حساب العمولة على حصة الفائض فقط
      const commission = this.calculateCommissionAmount({
        itemType: 'service',
        itemPrice: itemCommissionBase,
        commissionType: item.commissionType || 'percentage',
        commissionValue: item.commissionValue || 0,
      });

      breakdown.push({
        ...item,
        commissionBase: Math.round((itemCommissionBase + Number.EPSILON) * 100) / 100,
        commission,
      });

      totalCommission += commission;
    }

    totalCommission = Math.round((totalCommission + Number.EPSILON) * 100) / 100;

    return {
      baseSalary,
      totalWork,
      commissionBase,
      totalCommission,
      totalDue: baseSalary + totalCommission,
      breakdown,
      note: `فائض فوق المرتب: ${commissionBase} جنيه → عمولة: ${totalCommission} جنيه`,
    };
  }

  /**
   * حساب العمولة الشهرية الكاملة لموظف "مرتب + عمولة"
   * من CommissionLog المخزّن لكل الفواتير في الفترة
   * 
   * يُستخدم في التقارير الشهرية لحساب صافي المرتب النهائي
   * 
   * @param {string} employeeId  - معرف الموظف
   * @param {string} startDate   - بداية الفترة (YYYY-MM-DD)
   * @param {string} endDate     - نهاية الفترة (YYYY-MM-DD)
   * @returns {Object} ملخص الراتب النهائي
   */
  async calculateMonthlySalaryPlusCommission(employeeId, startDate, endDate) {
    const settings = await this.getEmployeeCommissionSettings(employeeId);

    if (settings.salaryType !== 'salary_plus_commission') {
      throw new Error('Employee is not of type salary_plus_commission');
    }

    const baseSalary = Number(settings.fixedSalary) || 0;

    // جلب كل سجلات العمولة في الفترة
    const logs = await this.getCommissionLog({
      employeeId,
      startDate,
      endDate,
    });

    // إجمالي قيمة الخدمات في الفترة
    const totalWork = logs.reduce((sum, log) => sum + (Number(log.itemPrice) || 0), 0);

    // الفائض فوق المرتب
    const commissionBase = Math.max(0, totalWork - baseSalary);

    if (commissionBase <= 0 || totalWork <= 0) {
      return {
        employeeId,
        employeeName: settings.employeeName,
        baseSalary,
        totalWork,
        commissionBase: 0,
        totalCommission: 0,
        totalDue: baseSalary,
        logsCount: logs.length,
        note: `إجمالي الشغل (${totalWork}) لم يتجاوز المرتب الأساسي (${baseSalary})`,
      };
    }

    // حساب العمولة على كل بند بنسبته من الفائض
    let totalCommission = 0;
    const breakdown = [];

    for (const log of logs) {
      const itemPrice = Number(log.itemPrice) || 0;
      const proportion = totalWork > 0 ? itemPrice / totalWork : 0;
      const itemCommissionBase = commissionBase * proportion;

      const commission = this.calculateCommissionAmount({
        itemType: log.itemType,
        itemPrice: itemCommissionBase,
        commissionType: log.commissionType || 'percentage',
        commissionValue: log.commissionValue || 0,
      });

      totalCommission += commission;

      breakdown.push({
        logId: log.id,
        itemName: log.itemName,
        itemPrice,
        commissionBase: Math.round((itemCommissionBase + Number.EPSILON) * 100) / 100,
        commission,
      });
    }

    totalCommission = Math.round((totalCommission + Number.EPSILON) * 100) / 100;

    return {
      employeeId,
      employeeName: settings.employeeName,
      baseSalary,
      totalWork,
      commissionBase,
      totalCommission,
      totalDue: baseSalary + totalCommission,
      logsCount: logs.length,
      breakdown,
      note: `فائض فوق المرتب: ${commissionBase} جنيه → عمولة: ${totalCommission} جنيه → إجمالي القبض: ${baseSalary + totalCommission} جنيه`,
    };
  }


  /**
   * تسجيل عمولة في السجل
   * @param {Object} data - بيانات العمولة
   * @returns {Promise<Object>} سجل العمولة المنشأ
   */
  async logCommission(data, transaction = null) {
    try {
      const {
        employeeId,
        invoiceId,
        itemType,
        itemId,
        itemName,
        itemPrice,
        commissionType,
        commissionValue,
        commissionAmount,
        period,
        periodDate,
      } = data;

      console.log('=== LOGGING COMMISSION ===');
      console.log('Employee ID:', employeeId);
      console.log('Item:', itemName, '| Type:', itemType);
      console.log('Commission Amount:', commissionAmount);
      console.log('Period Date:', periodDate);

      const commissionLog = await CommissionLog.create({
        employeeId,
        invoiceId,
        itemType,
        itemId,
        itemName,
        itemPrice,
        commissionType,
        commissionValue,
        commissionAmount,
        period,
        periodDate,
        createdAt: new Date(),
        isPaid: false,
      }, transaction ? { transaction } : {});

      console.log('Commission Log Created:', commissionLog.id);
      console.log('=== END COMMISSION LOG ===');

      return commissionLog.get({ plain: true });
    } catch (error) {
      console.error('Error logging commission:', error);
      throw error;
    }
  }

  /**
   * تعيين أو تحديث عمولة خدمة لموظف
   * @param {string} employeeId - معرف الموظف
   * @param {string} serviceId - معرف الخدمة
   * @param {Object} data - بيانات العمولة
   * @returns {Promise<Object>} العمولة المحدثة/المنشأة
   */
  async setServiceCommission(employeeId, serviceId, data) {
    try {
      const { commissionType, commissionValue, isActive = true } = data;

      let commission = await EmployeeServiceCommission.findOne({
        where: { employeeId, serviceId },
      });

      if (commission) {
        await commission.update({
          commissionType,
          commissionValue,
          isActive,
        });
      } else {
        commission = await EmployeeServiceCommission.create({
          employeeId,
          serviceId,
          commissionType,
          commissionValue,
          isActive,
        });
      }

      return commission.get({ plain: true });
    } catch (error) {
      console.error('Error setting service commission:', error);
      throw error;
    }
  }

  /**
   * تعيين أو تحديث عمولة منتج لموظف
   * @param {string} employeeId - معرف الموظف
   * @param {string|null} productId - معرف المنتج (null للافتراضي)
   * @param {Object} data - بيانات العمولة
   * @returns {Promise<Object>} العمولة المحدثة/المنشأة
   */
  async setProductCommission(employeeId, productId, data) {
    try {
      const { commissionType, commissionValue, isDefault = false, isActive = true } = data;

      const targetProductId = productId || null;

      let commission = await EmployeeProductCommission.findOne({
        where: {
          employeeId,
          productId: targetProductId,
        },
      });

      if (commission) {
        await commission.update({
          commissionType,
          commissionValue,
          isDefault,
          isActive,
        });
      } else {
        commission = await EmployeeProductCommission.create({
          employeeId,
          productId: targetProductId,
          commissionType,
          commissionValue,
          isDefault,
          isActive,
        });
      }

      return commission.get({ plain: true });
    } catch (error) {
      console.error('Error setting product commission:', error);
      throw error;
    }
  }


  /**
   * الحصول على كل عمولات الخدمات للموظف
   * @param {string} employeeId - معرف الموظف
   * @returns {Promise<Array>} قائمة عمولات الخدمات
   */
  async getEmployeeServiceCommissions(employeeId) {
    try {
      const commissions = await EmployeeServiceCommission.findAll({
        where: { employeeId },
        include: [
          {
            model: Service,
            as: 'service',
            attributes: ['id', 'name', 'price'],
          },
        ],
      });

      return commissions.map(c => c.get({ plain: true }));
    } catch (error) {
      console.error('Error getting employee service commissions:', error);
      throw error;
    }
  }

  /**
   * الحصول على كل عمولات المنتجات للموظف
   * @param {string} employeeId - معرف الموظف
   * @returns {Promise<Array>} قائمة عمولات المنتجات
   */
  async getEmployeeProductCommissions(employeeId) {
    try {
      const commissions = await EmployeeProductCommission.findAll({
        where: { employeeId },
        include: [
          {
            model: Product,
            as: 'product',
            attributes: ['id', 'name', 'price'],
            required: false,
          },
        ],
      });

      return commissions.map(c => c.get({ plain: true }));
    } catch (error) {
      console.error('Error getting employee product commissions:', error);
      throw error;
    }
  }

  /**
   * حذف عمولة خدمة
   * @param {string} commissionId - معرف العمولة
   * @returns {Promise<boolean>} حالة النجاح
   */
  async deleteServiceCommission(commissionId) {
    try {
      const commission = await EmployeeServiceCommission.findByPk(commissionId);

      if (!commission) {
        throw new Error('Commission not found');
      }

      await commission.destroy();
      return true;
    } catch (error) {
      console.error('Error deleting service commission:', error);
      throw error;
    }
  }

  /**
   * حذف عمولة منتج
   * @param {string} commissionId - معرف العمولة
   * @returns {Promise<boolean>} حالة النجاح
   */
  async deleteProductCommission(commissionId) {
    try {
      const commission = await EmployeeProductCommission.findByPk(commissionId);

      if (!commission) {
        throw new Error('Commission not found');
      }

      if (commission.isDefault && commission.productId === null) {
        throw new Error('Cannot delete default product commission');
      }

      await commission.destroy();
      return true;
    } catch (error) {
      console.error('Error deleting product commission:', error);
      throw error;
    }
  }

  /**
   * الحصول على سجل العمولات
   * @param {Object} filters - خيارات التصفية
   * @returns {Promise<Array>} سجلات العمولات
   */
  async getCommissionLog(filters = {}) {
    try {
      const {
        employeeId,
        invoiceId,
        startDate,
        endDate,
        isPaid,
        period,
        limit = 100,
        offset = 0,
      } = filters;

      const where = {};

      if (employeeId) {
        where.employeeId = employeeId;
      }

      if (invoiceId) {
        where.invoiceId = invoiceId;
      }

      if (startDate || endDate) {
        where.periodDate = {};
        if (startDate) {
          where.periodDate[Op.gte] = startDate;
        }
        if (endDate) {
          where.periodDate[Op.lte] = endDate;
        }
      }

      if (isPaid !== undefined) {
        where.isPaid = isPaid;
      }

      if (period) {
        where.period = period;
      }

      const logs = await CommissionLog.findAll({
        where,
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        include: [
          {
            model: Employee,
            as: 'employee',
            attributes: ['id', 'name'],
          },
        ],
      });

      return logs.map(log => log.get({ plain: true }));
    } catch (error) {
      console.error('Error getting commission log:', error);
      throw error;
    }
  }

  /**
   * تحديد العمولات كمدفوعة
   * @param {Array<string>} commissionIds - قائمة معرفات العمولات
   * @returns {Promise<number>} عدد السجلات المحدثة
   */
  async markCommissionsAsPaid(commissionIds) {
    try {
      const [updated] = await CommissionLog.update(
        {
          isPaid: true,
          paidAt: new Date(),
        },
        {
          where: {
            id: {
              [Op.in]: commissionIds,
            },
          },
        }
      );

      return updated;
    } catch (error) {
      console.error('Error marking commissions as paid:', error);
      throw error;
    }
  }

  /**
   * تحديث سجل عمولة يدوياً
   * @param {string} id - معرف السجل
   * @param {Object} data - البيانات الجديدة
   */
  async updateCommissionLog(id, data) {
    try {
      const log = await CommissionLog.findByPk(id);
      if (!log) throw new Error('Commission log not found');

      // Update fields
      const updatableFields = ['itemName', 'itemPrice', 'commissionAmount', 'periodDate', 'note'];
      const updates = {};

      updatableFields.forEach(field => {
        if (data[field] !== undefined) {
          updates[field] = data[field];
        }
      });

      // If updating itemPrice or commissionAmount, we might want to flag it as "manual override"
      // But for now just simple update

      await log.update(updates);
      return log.get({ plain: true });
    } catch (error) {
      console.error('Error updating commission log:', error);
      throw error;
    }
  }

  /**
   * حذف سجل عمولة
   * @param {string} id - معرف السجل
   */
  async deleteCommissionLog(id) {
    try {
      const log = await CommissionLog.findByPk(id);
      if (!log) throw new Error('Commission log not found');

      await log.destroy();
      return true;
    } catch (error) {
      console.error('Error deleting commission log:', error);
      throw error;
    }
  }
  /**
   * حذف جميع سجلات العمولات المرتبطة بفاتورة معينة
   * @param {string} invoiceId - معرف الفاتورة
   */
  async deleteLogsByInvoiceId(invoiceId, transaction = null) {
    try {
      const opts = { where: { invoiceId } };
      if (transaction) opts.transaction = transaction;
      await CommissionLog.destroy(opts);
      return true;
    } catch (error) {
      console.error('Error deleting commission logs by invoice id:', error);
      throw error;
    }
  }
}

export default new CommissionService();
