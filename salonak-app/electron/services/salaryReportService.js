/**
 * Salary Report Service
 * 
 * نظام تقارير المرتبات والعمولات
 * 
 * أنواع الموظفين:
 * 1. مرتب ثابت فقط (salary_only):
 *    - له مرتب أساسي
 *    - نسبة العمولة = 0% دائمًا
 *    - لا يتأثر بحجم الشغل
 * 
 * 2. عمولة فقط (commission_only):
 *    - المرتب الأساسي = 0
 *    - العمولة تختلف حسب الخدمة
 * 
 * 3. مرتب + عمولة (salary_plus_commission):
 *    - له مرتب أساسي
 *    - العمولة تُحسب بعد خصم المرتب الأساسي
 *    - CommissionBase = max(0, TotalWork − BaseSalary)
 *    - إذا كان TotalWork ≤ BaseSalary → Commission = 0
 * 
 * فترات القبض:
 * - يومي: شغل اليوم، قبض اليوم
 * - أسبوعي: شغل الأسبوع، قبض الأسبوع
 * - شهري: شغل الشهر، قبض الشهر
 */

import { toLocalDateString } from '../utils/localDate.js';
import { Employee } from '../models/Employee.js';
import { CommissionLog } from '../models/CommissionLog.js';
import { Invoice } from '../models/Invoice.js';
import { SalaryAdjustment } from '../models/SalaryAdjustment.js';
import commissionService from './commissionService.js';
import deductionService from './deductionService.js';
import bonusService from './bonusService.js';
import { Op } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

class SalaryReportService {
  /**
   * الحصول على تقرير العمولات اليومية للموظف
   * @param {string} employeeId - معرف الموظف
   * @param {string} date - التاريخ بتنسيق YYYY-MM-DD
   * @returns {Promise<Object>} تقرير العمولات اليومية
   */
  async getDailyCommissionReport(employeeId, date) {
    try {
      const employee = await Employee.findByPk(employeeId);
      
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      // Convert date to YYYY-MM-DD format to match periodDate in CommissionLog
      const dateStr = toLocalDateString(date);
      const nextDayStr = toLocalDateString(new Date(date).setDate(new Date(date).getDate() + 1));
      
      // الحصول على كل العمولات لهذا اليوم
      // Use range query to handle potential time components in old records
      const commissions = await CommissionLog.findAll({
        where: {
          employeeId,
          periodDate: {
            [Op.gte]: dateStr,
            [Op.lt]: nextDayStr
          }
        },
        order: [['createdAt', 'ASC']],
      });
      
      // حساب الإجماليات
      const serviceCommissions = commissions.filter(c => c.itemType === 'service');
      const productCommissions = commissions.filter(c => c.itemType === 'product');
      
      // الحصول على الخصومات لهذا اليوم
      const deductions = await deductionService.getByEmployee(employeeId, {
        startDate: dateStr,
        endDate: dateStr
      });
      
      const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);

      const totalServiceCommission = serviceCommissions.reduce((sum, c) => sum + c.commissionAmount, 0);
      const totalProductCommission = productCommissions.reduce((sum, c) => sum + c.commissionAmount, 0);
      const totalCommission = totalServiceCommission + totalProductCommission;
      
      const totalServiceSales = serviceCommissions.reduce((sum, c) => sum + c.itemPrice, 0);
      const totalProductSales = productCommissions.reduce((sum, c) => sum + c.itemPrice, 0);
      const totalSales = totalServiceSales + totalProductSales;
      
      return {
        employeeId: employee.id,
        employeeName: employee.name,
        date: dateStr,
        commissions,
        deductions, 
        summary: {
          totalCommission,
          totalServiceCommission,
          totalProductCommission,
          totalDeductions,
          totalSales,
          totalServiceSales,
          totalProductSales,
          serviceCount: serviceCommissions.length,
          productCount: productCommissions.length,
        },
      };
    } catch (error) {
      console.error('Error getting daily commission report:', error);
      throw error;
    }
  }
  
  /**
   * الحصول على تقرير العمولات الشهرية للموظف
   * @param {string} employeeId - معرف الموظف
   * @param {number} year - السنة
   * @param {number} month - الشهر (1-12)
   * @returns {Promise<Object>} تقرير العمولات الشهرية
   */
  async getMonthlyCommissionReport(employeeId, year, month) {
    try {
      const employee = await Employee.findByPk(employeeId);
      
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      // حساب تواريخ الفترة (شهر تقويمي: من أول يوم إلى آخر يوم في الشهر)
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0);
      
      // الحصول على كل العمولات لهذه الفترة
      const commissions = await CommissionLog.findAll({
        where: {
          employeeId,
          periodDate: {
            [Op.gte]: toLocalDateString(startDate),
            [Op.lte]: toLocalDateString(endDate),
          },
        },
        order: [['periodDate', 'ASC'], ['createdAt', 'ASC']],
      });
      
      // حساب الإجماليات
      const serviceCommissions = commissions.filter(c => c.itemType === 'service');
      const productCommissions = commissions.filter(c => c.itemType === 'product');
      
      const totalServiceCommission = serviceCommissions.reduce((sum, c) => sum + c.commissionAmount, 0);
      const totalProductCommission = productCommissions.reduce((sum, c) => sum + c.commissionAmount, 0);
      const totalCommission = totalServiceCommission + totalProductCommission;
      
      const totalServiceSales = serviceCommissions.reduce((sum, c) => sum + c.itemPrice, 0);
      const totalProductSales = productCommissions.reduce((sum, c) => sum + c.itemPrice, 0);
      const totalSales = totalServiceSales + totalProductSales;
      
      // تجميع حسب اليوم
      const dailyBreakdown = {};
      
      commissions.forEach(c => {
        const date = c.periodDate;
        if (!dailyBreakdown[date]) {
          dailyBreakdown[date] = {
            date,
            services: [],
            products: [],
            totalCommission: 0,
            totalSales: 0,
          };
        }
        
        if (c.itemType === 'service') {
          dailyBreakdown[date].services.push(c);
        } else {
          dailyBreakdown[date].products.push(c);
        }
        
        dailyBreakdown[date].totalCommission += c.commissionAmount;
        dailyBreakdown[date].totalSales += c.itemPrice;
      });
      
      return {
        employeeId: employee.id,
        employeeName: employee.name,
        year,
        month,
        periodStart: toLocalDateString(startDate),
        periodEnd: toLocalDateString(endDate),
        commissions,
        dailyBreakdown: Object.values(dailyBreakdown),
        summary: {
          totalCommission,
          totalServiceCommission,
          totalProductCommission,
          totalSales,
          totalServiceSales,
          totalProductSales,
          serviceCount: serviceCommissions.length,
          productCount: productCommissions.length,
        },
      };
    } catch (error) {
      console.error('Error getting monthly commission report:', error);
      throw error;
    }
  }
  
  /**
   * حساب المرتب الشهري للموظف
   * 
   * منطق الحساب:
   * - salary_only: المستحق = المرتب الأساسي - الخصومات
   * - commission_only: المستحق = مجموع العمولات - الخصومات
   * - salary_plus_commission:
   *   - CommissionBase = max(0, TotalWork − BaseSalary)
   *   - Commission = عمولات على CommissionBase
   *   - المستحق = BaseSalary + Commission - الخصومات
   * 
   * @param {string} employeeId - معرف الموظف
   * @param {number} year - السنة
   * @param {number} month - الشهر (1-12)
   * @returns {Promise<Object>} حساب المرتب
   */
  async calculateMonthlySalary(employeeId, year, month) {
    try {
      const employee = await Employee.findByPk(employeeId);
      
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      const settings = await commissionService.getEmployeeCommissionSettings(employeeId);

      // لا نقوم بأي اشتقاق تلقائي من قيم الخصومات.
      // المرتب الأساسي يأتي فقط من fixedSalary الذي أدخله المستخدم.
      const configuredBaseSalary = Number(settings.fixedSalary) || 0;
      let monthlyFixedSalary = settings.salaryType === 'commission_only' ? 0 : configuredBaseSalary;
      
      // الحصول على تقرير العمولات الشهرية
      const commissionReport = await this.getMonthlyCommissionReport(employeeId, year, month);
      
      const { totalCommission, totalSales, totalServiceCommission, totalProductCommission } = commissionReport.summary;

      // الحصول على الخصومات لنفس الفترة
      const deductions = await deductionService.getByEmployee(employeeId, {
        startDate: commissionReport.periodStart,
        endDate: commissionReport.periodEnd
      });

      const totalDeductions = deductions.filter(d => d.type !== 'withdrawal').reduce((sum, d) => sum + d.amount, 0);
      
      let baseSalary = 0;
      let calculatedCommission = 0;
      let totalDue = 0;
      let calculation = {};
      
      // الحساب بناءً على نوع المرتب
      if (settings.salaryType === 'salary_only') {
        // ════════════════════════════════════════════════════════════
        // مرتب ثابت فقط - لا عمولة
        // ════════════════════════════════════════════════════════════
        baseSalary = monthlyFixedSalary;
        calculatedCommission = 0;
        totalDue = baseSalary - totalDeductions;
        
        calculation = {
          type: 'salary_only',
          typeAr: 'مرتب ثابت فقط',
          baseSalary,
          totalDeductions,
          totalDue,
          note: 'الموظف يحصل على مرتب ثابت فقط',
        };
        
      } else if (settings.salaryType === 'commission_only') {
        // ════════════════════════════════════════════════════════════
        // عمولة فقط - مجموع كل العمولات
        // ════════════════════════════════════════════════════════════
        baseSalary = 0;
        calculatedCommission = totalCommission;
        totalDue = calculatedCommission - totalDeductions;
        
        calculation = {
          type: 'commission_only',
          typeAr: 'عمولة فقط',
          totalCommission: calculatedCommission,
          serviceCommission: totalServiceCommission,
          productCommission: totalProductCommission,
          totalWork: totalSales,
          serviceCount: commissionReport.summary.serviceCount,
          productCount: commissionReport.summary.productCount,
          totalDeductions,
          totalDue,
          note: 'الموظف يحصل على عمولة على كل خدمة',
        };
        
      } else if (settings.salaryType === 'salary_plus_commission') {
        // ════════════════════════════════════════════════════════════
        // مرتب + عمولة على الفائض
        // المعادلة: Commission = CommissionRate × max(0, TotalWork − BaseSalary)
        // نسبة العمولة = نسبة الموظف الافتراضية (مثلاً 10%)
        // الخصومات لا تقلل التارجت - تُخصم من الإجمالي النهائي فقط
        // ════════════════════════════════════════════════════════════
        baseSalary = monthlyFixedSalary;
        
        // حساب الفائض
        const commissionBase = Math.max(0, totalSales - baseSalary);
        
        if (commissionBase > 0) {
          // حساب العمولة مباشرة بنسبة الموظف على الفائض
          const commissionRate = settings.defaultCommissionValue || 0;
          const commissionType = settings.defaultCommissionType || 'percentage';
          
          if (commissionType === 'percentage') {
            calculatedCommission = (commissionBase * commissionRate) / 100;
          } else {
            // عمولة ثابتة
            calculatedCommission = commissionRate;
          }
          
          calculatedCommission = Math.round((calculatedCommission + Number.EPSILON) * 100) / 100;
          totalDue = (baseSalary + calculatedCommission) - totalDeductions;
          
          calculation = {
            type: 'salary_plus_commission',
            typeAr: 'مرتب ثابت + عمولة',
            baseSalary,
            totalWork: totalSales,
            commissionBase,
            commissionRate: `${commissionRate}${commissionType === 'percentage' ? '%' : ' ج.م'}`,
            totalCommission: calculatedCommission,
            totalDeductions,
            totalDue,
            formula: `العمولة = ${commissionRate}% × (${totalSales} - ${baseSalary}) = ${commissionRate}% × ${commissionBase}`,
            note: 'العمولة تُحسب على ما يزيد عن المرتب الأساسي',
          };
        } else {
          // TotalWork ≤ BaseSalary → Commission = 0
          calculatedCommission = 0;
          totalDue = baseSalary - totalDeductions;
          
          calculation = {
            type: 'salary_plus_commission',
            typeAr: 'مرتب ثابت + عمولة',
            baseSalary,
            totalWork: totalSales,
            commissionBase: 0,
            totalCommission: 0,
            totalDeductions,
            totalDue,
            formula: `العمولة = 0 (لأن ${totalSales} ≤ ${baseSalary})`,
            note: 'إجمالي الشغل لم يتجاوز المرتب الأساسي',
          };
        }
        
      } else {
        // ════════════════════════════════════════════════════════════
        // حالة غير معروفة - معاملة كعمولة فقط
        // ════════════════════════════════════════════════════════════
        calculatedCommission = totalCommission;
        totalDue = calculatedCommission - totalDeductions;
        
        calculation = {
          type: 'unknown_fallback',
          typeAr: 'نوع غير محدد',
          totalCommission: calculatedCommission,
          totalDeductions,
          totalDue,
          totalDue,
        };
      }
      
      // --- إضافة الحوافز التلقائية (Bonuses) ---
      const bonuses = await bonusService.calculateEmployeeBonuses(employeeId, commissionReport.periodStart, commissionReport.periodEnd);
      const totalBonuses = bonuses.reduce((sum, b) => sum + b.totalReward, 0);
      
      totalDue += totalBonuses;
      
      // تحديث كائن الحساب ليشمل الحوافز
      calculation.totalBonuses = totalBonuses;
      calculation.bonuses = bonuses;
      calculation.totalDue = totalDue; // تحديث الإجمالي النهائي
      
      // التأكد من أن المستحق ليس سالبًا (اختياري)
      // totalDue = Math.max(0, totalDue);

      return {
        employeeId: employee.id,
        employeeName: employee.name,
        year,
        month,
        periodStart: commissionReport.periodStart,
        periodEnd: commissionReport.periodEnd,
        salaryType: settings.salaryType,
        salaryPeriod: settings.salaryPeriod,
        calculation,
        commissionSummary: commissionReport.summary,
        deductionSummary: {
          count: deductions.length,
          totalAmount: totalDeductions,
          details: deductions
        },
        dailyBreakdown: commissionReport.dailyBreakdown,
      };
    } catch (error) {
      console.error('Error calculating monthly salary:', error);
      throw error;
    }
  }
  
  /**
   * الحصول على ملخص الموظف حسب الفترة
   * 
   * الملخص يشمل:
   * - عدد الخدمات المنفذة
   * - إجمالي الشغل
   * - إجمالي العمولة
   * - المرتب الأساسي
   * - صافي القبض
   * 
   * @param {string} employeeId - معرف الموظف
   * @param {string} period - الفترة (daily/weekly/monthly)
   * @param {string} date - تاريخ البداية
   * @param {string} endDateParam - تاريخ النهاية (اختياري - إذا لم يُحدد، يتم حسابه تلقائياً)
   * @returns {Promise<Object>} ملخص الموظف
   */
  async getEmployeeSummary(employeeId, period, date, endDateParam = null) {
    try {
      const employee = await Employee.findByPk(employeeId);
      
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      const settings = await commissionService.getEmployeeCommissionSettings(employeeId);
      
      let startDate, endDate, queryEndDate, periodLabel;
      const now = new Date(date);
      
      // إذا تم تحديد endDateParam، استخدمه مباشرة
      if (endDateParam) {
        startDate = toLocalDateString(date);
        endDate = toLocalDateString(endDateParam);
        
        // Calculate next day for query
        const nextDay = new Date(endDateParam);
        nextDay.setDate(nextDay.getDate() + 1);
        queryEndDate = toLocalDateString(nextDay);
        
        // تحديد التسمية بناءً على period
        periodLabel = period === 'daily' ? 'يومي' : period === 'weekly' ? 'أسبوعي' : 'شهري';
      } else {
        // الحساب التلقائي للفترة (الكود القديم)
        switch (period) {
          case 'daily':
            // Convert to YYYY-MM-DD format to match periodDate in CommissionLog
            const dailyDate = new Date(date);
            startDate = toLocalDateString(dailyDate);
            endDate = startDate;
            
            // Calculate next day for query (to include time components if any)
            const nextDay = new Date(dailyDate);
            nextDay.setDate(nextDay.getDate() + 1);
            queryEndDate = toLocalDateString(nextDay);
            
            periodLabel = 'يومي';
            break;
          case 'weekly':
            // بداية الأسبوع (الأحد)
            const dayOfWeek = now.getDay();
            const weekStart = new Date(now);
            weekStart.setDate(now.getDate() - dayOfWeek);
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);
            startDate = toLocalDateString(weekStart);
            endDate = toLocalDateString(weekEnd);
            
            // Query end date is day after week end
            const queryWeekEnd = new Date(weekEnd);
            queryWeekEnd.setDate(queryWeekEnd.getDate() + 1);
            queryEndDate = toLocalDateString(queryWeekEnd);
            
            periodLabel = 'أسبوعي';
            break;
          case 'monthly':
          default:
            // الشهر الكامل
            const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
            const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            startDate = toLocalDateString(monthStart);
            endDate = toLocalDateString(monthEnd);
            
            // Query end date is day after month end
            const queryMonthEnd = new Date(monthEnd);
            queryMonthEnd.setDate(queryMonthEnd.getDate() + 1);
            queryEndDate = toLocalDateString(queryMonthEnd);
            
            periodLabel = 'شهري';
            break;
        }
      }
      
      // الحصول على العمولات للفترة
      // Note: We use [Op.val.lt] queryEndDate to cover both DATEONLY ('2023-01-01') 
      // and potentially old DATETIME ('2023-01-01T15:30:00') records.
      const commissions = await CommissionLog.findAll({
        where: {
          employeeId,
          periodDate: {
            [Op.gte]: startDate,
            [Op.lt]: queryEndDate,
          },
        },
      });
      
      const serviceCommissions = commissions.filter(c => c.itemType === 'service');
      const productCommissions = commissions.filter(c => c.itemType === 'product');
      
      const totalServiceCommission = serviceCommissions.reduce((sum, c) => sum + c.commissionAmount, 0);
      const totalProductCommission = productCommissions.reduce((sum, c) => sum + c.commissionAmount, 0);
      
      const totalServiceSales = serviceCommissions.reduce((sum, c) => sum + c.itemPrice, 0);
      const totalProductSales = productCommissions.reduce((sum, c) => sum + c.itemPrice, 0);
      const totalSales = totalServiceSales + totalProductSales;
      
      // الحصول على الخصومات
      const deductions = await deductionService.getByEmployee(employeeId, {
        startDate,
        endDate
      });
      const totalDeductions = deductions.filter(d => d.type !== 'withdrawal').reduce((sum, d) => sum + d.amount, 0);

      // 🟡 الحصول على التسويات اليدوية (Manual Adjustments)
      // قد تكون موجبة (إضافة) أو سالبة (خصم)
      const manualAdjustments = await SalaryAdjustment.findAll({
        where: {
          employeeId: employeeId,
          date: {
            [Op.gte]: startDate,
            [Op.lte]: endDate
          }
        }
      });
      const totalManualAdjustments = manualAdjustments.reduce((sum, adj) => sum + adj.amount, 0);
      
      // ---------------------------------------------------------
      // منطق الحساب المتقدم (يومي vs تجميعي)
      // ---------------------------------------------------------

      let finalBaseSalary = 0;
      let finalTotalSales = 0;
      let finalTotalServiceSales = 0;
      let finalTotalProductSales = 0;
      let finalTotalCommission = 0;
      let finalServiceCommission = 0;
      let finalProductCommission = 0;
      
      let detailedBreakdown = []; // لتخزين تفاصيل الحساب يوم بيوم
      
      const salaryPeriodSetting = settings.salaryPeriod || 'monthly';

      if (salaryPeriodSetting === 'daily') {
        // 🟢 مسار الحساب اليومي (Daily Calculation Path)
        // يتم حساب كل يوم بشكل مستقل ثم جمع النتائج
        // هذا يمنع "أكل" العمولات المستحقة في أيام الفائض بواسطة أيام العجز

        // 1. توليد قائمة بكل الأيام في الفترة
        const days = [];
        let currentIter = new Date(startDate);
        const endIter = new Date(endDate);
        
        while (currentIter <= endIter) {
          days.push(toLocalDateString(currentIter));
          currentIter.setDate(currentIter.getDate() + 1);
        }

        // 2. تجهيز البيانات حسب اليوم
        const dailyData = {};
        days.forEach(day => {
          dailyData[day] = {
            serviceSales: 0,
            productSales: 0,
            serviceCommission: 0,
            productCommission: 0,
            transactions: [] // لتخزين المعاملات للرجوع إليها
          };
        });

        commissions.forEach(c => {
          // Normalize date to YYYY-MM-DD
          let d = c.periodDate;
          if (d instanceof Date) d = toLocalDateString(d);
          else if (typeof d === 'string' && d.includes('T')) d = d.split('T')[0];
          
          if (dailyData[d]) {
            if (c.itemType === 'service') {
              dailyData[d].serviceSales += c.itemPrice;
              dailyData[d].serviceCommission += c.commissionAmount;
            } else {
              dailyData[d].productSales += c.itemPrice;
              dailyData[d].productCommission += c.commissionAmount;
            }
            dailyData[d].transactions.push(c);
          }
        });

        // 3. الحساب التكراري لكل يوم
        // لا نشتق قيمة اليوم من الراتب أو من الخصومات.
        // لو الموظف يومي، fixedSalary نفسه هو قيمة اليوم التي أدخلها المستخدم.
        const dailyBaseSalary = settings.salaryType === 'commission_only'
          ? 0
          : (Number(settings.fixedSalary) || 0);

        days.forEach(day => {
          const dayData = dailyData[day];
          const dayTotalSales = dayData.serviceSales + dayData.productSales;
          
          finalBaseSalary += dailyBaseSalary;
          finalTotalServiceSales += dayData.serviceSales;
          finalTotalProductSales += dayData.productSales;
          finalTotalSales += dayTotalSales;

          let dayServiceCommission = 0;
          let dayProductCommission = 0;

          let note = '';

          if (settings.salaryType === 'salary_plus_commission') {
            // حساب العمولة مباشرة بنسبة الموظف على الفائض اليومي
            const commissionBase = Math.max(0, dayTotalSales - dailyBaseSalary);
            const commissionRate = settings.defaultCommissionValue || 0;
            const commissionType = settings.defaultCommissionType || 'percentage';
            
            if (commissionBase > 0) {
              if (commissionType === 'percentage') {
                dayServiceCommission = (commissionBase * commissionRate) / 100;
              } else {
                dayServiceCommission = commissionRate;
              }
              dayServiceCommission = Math.round((dayServiceCommission + Number.EPSILON) * 100) / 100;
              dayProductCommission = 0; // العمولة محسوبة مباشرة على الفائض
              note = `تم تحقيق تارجت اليوم (عمولة ${commissionRate}%)`;
            } else {
              dayServiceCommission = 0;
              dayProductCommission = 0;
              note = 'لم يتم تحقيق التارجت';
            }
          } else if (settings.salaryType === 'commission_only') {
            dayServiceCommission = dayData.serviceCommission;
            dayProductCommission = dayData.productCommission;
            note = 'نظام عمولة فقط';
          } else { // salary_only
            dayServiceCommission = 0;
            dayProductCommission = 0; // في نظام الراتب فقط، لا توجد عمولة منتجات (إلا لو تغيرت السياسة)
            note = 'راتب ثابت فقط';
          }

          // حساب التسويات لهذا اليوم
          const dayAdjustments = manualAdjustments.filter(adj => adj.date === day);
          const dayAdjustmentAmount = dayAdjustments.reduce((sum, adj) => sum + adj.amount, 0);
          const adjustmentNote = dayAdjustments.map(a => `${a.amount > 0 ? '+' : ''}${a.amount} (${a.reason})`).join(', ');

          finalServiceCommission += dayServiceCommission;
          finalProductCommission += dayProductCommission;

          // إضافة تفاصيل اليوم
          detailedBreakdown.push({
            date: day,
            baseSalary: dailyBaseSalary,
            totalSales: dayTotalSales,
            target: dailyBaseSalary, // في نظام salary_plus_commission، الراتب هو التارجت
            achieved: dayTotalSales >= dailyBaseSalary,
            commissionBase: Math.max(0, dayTotalSales - dailyBaseSalary),
            serviceCommission: dayServiceCommission,
            productCommission: dayProductCommission,
            totalCommission: dayServiceCommission + dayProductCommission,
            transactionsCount: dayData.transactions.length,
            adjustments: dayAdjustmentAmount,
            adjustmentNote: adjustmentNote,
            note: note + (adjustmentNote ? ` | ${adjustmentNote}` : '')
          });
        });
        
        // في النظام اليومي، الراتب الأساسي هو مجموع رواتب الأيام
        // لا نحتاج لتقسيم أو ضرب إضافي لأن fixedSalary هو لليوم الواحد

      } else {
        // 🟠 مسار الحساب التجميعي (Aggregated Calculation Path) - للموظف الشهري/الأسبوعي
        // يتم حساب الإجماليات للفترة ككل ثم تطبيق القواعد

        finalTotalSales = totalSales;
        finalTotalServiceSales = totalServiceSales;
        finalTotalProductSales = totalProductSales;

        // 1. حساب الراتب الأساسي للفترة
        // ─────────────────────────────────────────────────────────────
        // لا توجد أي افتراضات أو تحويلات تلقائية:
        // المرتب الأساسي هو نفس fixedSalary الذي أدخله المستخدم لهذه الفترة.
        // ─────────────────────────────────────────────────────────────
        finalBaseSalary = settings.salaryType === 'commission_only'
          ? 0
          : (Number(settings.fixedSalary) || 0);

        // 2. تطبيق قواعد العمولة على الإجمالي
        // ─────────────────────────────────────────────────────────────
        // IMPORTANT: لا نجمع commissionAmount من الـ Log مباشرة لأن
        // قيمها قد تكون 0 (مؤجلة) أو قديمة (قبل التصحيح).
        // بدلاً من ذلك نعيد احتساب العمولة بالمعادلة الصحيحة.
        // ─────────────────────────────────────────────────────────────
        let adjustedServiceCommission = 0;
        let adjustedProductCommission = 0;

        if (settings.salaryType === 'salary_plus_commission') {
          // ============================================================
          // SALARY + COMMISSION FORMULA:
          //   CommissionBase = max(0, totalSales - baseSalary)
          //   Commission     = CommissionBase × rate%
          //
          // مثال: مرتب = 5000, شغل = 6000, نسبة = 10%
          //   CommissionBase = 1000
          //   Commission     = 100
          //   إجمالي القبض  = 5100
          // ============================================================
          const commissionBase = Math.max(0, finalTotalSales - finalBaseSalary);

          console.log(`[getEmployeeSummary][salary+commission] baseSalary=${finalBaseSalary}, totalSales=${finalTotalSales}, commissionBase=${commissionBase}`);

          if (commissionBase > 0) {
            const commissionRate = settings.defaultCommissionValue || 0;
            const commissionType = settings.defaultCommissionType || 'percentage';

            if (commissionType === 'percentage') {
              adjustedServiceCommission = (commissionBase * commissionRate) / 100;
            } else {
              // عمولة ثابتة — تُطبق مرة واحدة على الفائض
              adjustedServiceCommission = commissionRate;
            }
            adjustedServiceCommission = Math.round((adjustedServiceCommission + Number.EPSILON) * 100) / 100;
          }
          adjustedProductCommission = 0;

          console.log(`[getEmployeeSummary][salary+commission] commission=${adjustedServiceCommission}, totalDue=${finalBaseSalary + adjustedServiceCommission}`);

        } else if (settings.salaryType === 'commission_only') {
          // عمولة فقط — نستخدم القيم الفعلية من الـ Log
          adjustedServiceCommission = totalServiceCommission;
          adjustedProductCommission = totalProductCommission;
        } else {
          // salary_only — لا عمولة
          adjustedServiceCommission = 0;
          adjustedProductCommission = 0;
        }

        finalServiceCommission = adjustedServiceCommission;
        finalProductCommission = adjustedProductCommission;
      }

      finalTotalCommission = finalServiceCommission + finalProductCommission;

      // ---------------------------------------------------------
      // حساب الصافي النهائي
      // ---------------------------------------------------------
      
      let netPay = 0;
      if (settings.salaryType === 'salary_only') {
        netPay = finalBaseSalary - totalDeductions;
      } else if (settings.salaryType === 'commission_only') {
        netPay = finalTotalCommission - totalDeductions;
      } else { // salary_plus_commission
        netPay = finalBaseSalary + finalTotalCommission - totalDeductions;
      }

      // --- إضافة الحوافز التلقائية ---
      const bonuses = await bonusService.calculateEmployeeBonuses(employeeId, startDate, endDate);
      const totalBonuses = bonuses.reduce((sum, b) => sum + b.totalReward, 0);
      
      
      netPay += totalBonuses;
      netPay += totalManualAdjustments; // إضافة التسويات اليدوية
      
      return {
        employeeId: employee.id,
        employeeName: employee.name,
        period: periodLabel,
        periodType: period,
        startDate,
        endDate,
        salaryType: settings.salaryType,
        summary: {
          bonuses,
          totalBonuses,
          totalAdjustments: totalManualAdjustments, // القيمة الإجمالية للتسويات
          manualAdjustments, // التفاصيل الخام إذا لزم الأمر
          dailyBreakdown: detailedBreakdown,
          serviceCount: serviceCommissions.length,
          productCount: productCommissions.length,
          totalWork: finalTotalSales,
          totalServiceSales: finalTotalServiceSales,
          totalProductSales: finalTotalProductSales,
          
          totalCommission: finalTotalCommission,
          totalServiceCommission: finalServiceCommission,
          totalProductCommission: finalProductCommission,
          
          rawTotalCommission: totalServiceCommission + totalProductCommission,
          baseSalary: finalBaseSalary,
          totalDeductions,
          netPay,
        },
      };
    } catch (error) {
      console.error('Error getting employee summary:', error);
      throw error;
    }
  }
  
  /**
   * الحصول على مرتبات كل الموظفين لشهر معين
   * @param {number} year - السنة
   * @param {number} month - الشهر (1-12)
   * @returns {Promise<Array>} قائمة حسابات المرتبات
   */
  async getAllMonthlySalaries(year, month) {
    try {
      const employees = await Employee.findAll({
        where: { isActive: true },
      });
      
      const salaries = [];
      
      for (const employee of employees) {
        try {
          const salary = await this.calculateMonthlySalary(employee.id, year, month);
          salaries.push(salary);
        } catch (error) {
          console.error(`Error calculating salary for employee ${employee.id}:`, error);
          // الاستمرار مع بقية الموظفين
        }
      }
      
      return salaries;
    } catch (error) {
      console.error('Error getting all monthly salaries:', error);
      throw error;
    }
  }
}

export default new SalaryReportService();
