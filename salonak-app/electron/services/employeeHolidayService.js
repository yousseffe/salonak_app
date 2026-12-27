import { toLocalDateString } from '../utils/localDate.js';
import { Op } from 'sequelize';

// Lazy loading for models
let EmployeeHoliday, Employee;

const loadModels = async () => {
  if (!EmployeeHoliday) {
    const holidayModule = await import('../models/EmployeeHoliday.js');
    EmployeeHoliday = holidayModule.EmployeeHoliday;
    
    const employeeModule = await import('../models/Employee.js');
    Employee = employeeModule.Employee;
  }
};

const DAY_NAMES = {
  0: 'الأحد',
  1: 'الاثنين',
  2: 'الثلاثاء',
  3: 'الأربعاء',
  4: 'الخميس',
  5: 'الجمعة',
  6: 'السبت'
};

/**
 * خدمة إدارة إجازات الموظفين
 */
class EmployeeHolidayService {
  /**
   * جلب إجازات موظف معين
   */
  async getByEmployee(employeeId, filters = {}) {
    await loadModels();
    
    const where = { employeeId };
    
    if (filters.type) {
      where.type = filters.type;
    }
    
    if (filters.startDate && filters.endDate) {
      where.startDate = { [Op.between]: [filters.startDate, filters.endDate] };
    }
    
    const holidays = await EmployeeHoliday.findAll({
      where,
      order: [['type', 'ASC'], ['dayOfWeek', 'ASC'], ['startDate', 'DESC']]
    });
    
    return holidays.map(h => ({
      ...h.toJSON(),
      dayName: h.dayOfWeek !== null ? DAY_NAMES[h.dayOfWeek] : null
    }));
  }

  /**
   * جلب أيام الأوف الأسبوعية لموظف
   */
  async getWeeklyDaysOff(employeeId) {
    await loadModels();
    
    const holidays = await EmployeeHoliday.findAll({
      where: { employeeId, type: 'weekly' }
    });
    
    // FIX BUG-029: Include id for deletion/editing support
    return holidays.map(h => ({
      id: h.id,
      dayOfWeek: h.dayOfWeek,
      dayName: DAY_NAMES[h.dayOfWeek]
    }));
  }

  /**
   * تعيين أيام الأوف الأسبوعية لموظف
   */
  async setWeeklyDaysOff(employeeId, daysOfWeek) {
    await loadModels();
    
    // حذف الأيام القديمة
    await EmployeeHoliday.destroy({
      where: { employeeId, type: 'weekly' }
    });
    
    // إضافة الأيام الجديدة
    const holidays = await Promise.all(
      daysOfWeek.map(day => 
        EmployeeHoliday.create({
          employeeId,
          type: 'weekly',
          dayOfWeek: day,
          isApproved: true
        })
      )
    );
    
    return holidays.map(h => ({
      ...h.toJSON(),
      dayName: DAY_NAMES[h.dayOfWeek]
    }));
  }

  /**
   * إضافة إجازة لموظف
   */
  async addHoliday(employeeId, data) {
    await loadModels();
    
    const holiday = await EmployeeHoliday.create({
      employeeId,
      type: data.type || 'vacation',
      startDate: data.startDate,
      endDate: data.endDate || data.startDate,
      reason: data.reason,
      isApproved: data.isApproved !== false,
      createdBy: data.createdBy,
      notes: data.notes
    });

    console.log('✅ Holiday Created:', holiday.toJSON());
    return holiday.toJSON();
  }

  /**
   * حذف إجازة
   */
  async deleteHoliday(holidayId) {
    await loadModels();
    
    const holiday = await EmployeeHoliday.findByPk(holidayId);
    if (holiday) {
      await holiday.destroy();
      return true;
    }
    return false;
  }

  /**
   * التحقق إذا كان اليوم إجازة للموظف
   */
  async isHolidayForEmployee(employeeId, date) {
    await loadModels();
    
    const d = new Date(date);
    const dayOfWeek = d.getDay();
    const dateStr = toLocalDateString(d);
    
    // تحقق من أيام الأوف الأسبوعية
    const weeklyOff = await EmployeeHoliday.findOne({
      where: { employeeId, type: 'weekly', dayOfWeek }
    });
    
    if (weeklyOff) {
      return { isHoliday: true, type: 'weekly', dayName: DAY_NAMES[dayOfWeek] };
    }
    
    // تحقق من الإجازات المحددة
    const specificHoliday = await EmployeeHoliday.findOne({
      where: {
        employeeId,
        type: { [Op.ne]: 'weekly' },
        startDate: { [Op.lte]: dateStr },
        endDate: { [Op.gte]: dateStr },
        isApproved: true
      }
    });
    
    if (specificHoliday) {
      // Return the exact holiday type and reason
      return { 
        isHoliday: true, 
        type: specificHoliday.type, 
        reason: specificHoliday.reason || (specificHoliday.type === 'unpaid' ? 'إجازة بدون مرتب' : 'إجازة')
      };
    }
    
    return { isHoliday: false };
  }

  /**
   * جلب ملخص إجازات موظف لشهر معين
   */
  async getMonthlySummary(employeeId, month) {
    await loadModels();
    
    const [year, monthNum] = month.split('-').map(Number);
    const startDate = new Date(year, monthNum - 1, 1);
    const endDate = new Date(year, monthNum, 0);
    
    // أيام الأوف الأسبوعية
    const weeklyDaysOff = await this.getWeeklyDaysOff(employeeId);
    
    // حساب عدد أيام الأوف في الشهر
    let weeklyOffCount = 0;
    const current = new Date(startDate);
    while (current <= endDate) {
      if (weeklyDaysOff.some(d => d.dayOfWeek === current.getDay())) {
        weeklyOffCount++;
      }
      current.setDate(current.getDate() + 1);
    }
    
    // الإجازات الأخرى
    const otherHolidays = await EmployeeHoliday.findAll({
      where: {
        employeeId,
        type: { [Op.ne]: 'weekly' },
        startDate: { [Op.between]: [toLocalDateString(startDate), toLocalDateString(endDate)] },
        isApproved: true
      }
    });
    
    let vacationDays = 0;
    let sickDays = 0;
    let officialDays = 0;
    let unpaidDays = 0;
    
    otherHolidays.forEach(h => {
      const start = new Date(h.startDate);
      const end = new Date(h.endDate);
      const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
      
      switch (h.type) {
        case 'vacation': vacationDays += days; break;
        case 'sick': sickDays += days; break;
        case 'official': officialDays += days; break;
        case 'unpaid': unpaidDays += days; break;
      }
    });
    
    return {
      month,
      weeklyDaysOff: weeklyDaysOff.map(d => d.dayName),
      weeklyOffCount,
      vacationDays,
      sickDays,
      officialDays,
      unpaidDays,
      totalHolidays: weeklyOffCount + vacationDays + sickDays + officialDays + unpaidDays,
      holidays: otherHolidays.map(h => h.toJSON())
    };
  }

  /**
   * جلب كل الموظفين مع أيام إجازاتهم
   */
  async getAllEmployeesWithHolidays() {
    await loadModels();
    
    const employees = await Employee.findAll({
      where: { isActive: true },
      order: [['name', 'ASC']]
    });
    
    const result = await Promise.all(
      employees.map(async (emp) => {
        const weeklyDaysOff = await this.getWeeklyDaysOff(emp.id);
        return {
          employee: emp.toJSON(),
          weeklyDaysOff
        };
      })
    );
    
    return result;
  }
  /**
   * جلب معلومات الإجازات لكل الموظفين لليوم الحالي
   */
  async getTodayHolidays() {
    await loadModels();
    
    const today = new Date().toLocaleDateString('en-CA');
    const employees = await Employee.findAll({ where: { isActive: true } });
    
    const result = {};
    
    await Promise.all(employees.map(async (emp) => {
      const status = await this.isHolidayForEmployee(emp.id, today);
      if (status.isHoliday) {
        result[emp.id] = status;
      }
    }));
    
    return result;
  }
}

export default new EmployeeHolidayService();
