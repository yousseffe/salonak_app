import { toLocalDateString } from '../utils/localDate.js';
import { Op } from 'sequelize';

// Lazy loading variables
let Attendance, Deduction, Incentive, MonthlyGraceBalance, Employee, EmployeeHoliday;
let attendanceService, deductionService, incentiveService, attendanceRuleService;

const loadDependencies = async () => {
  if (!Attendance) {
    Attendance = (await import('../models/Attendance.js')).Attendance;
    Deduction = (await import('../models/Deduction.js')).Deduction;
    Incentive = (await import('../models/Incentive.js')).Incentive;
    MonthlyGraceBalance = (await import('../models/MonthlyGraceBalance.js')).MonthlyGraceBalance;
    Employee = (await import('../models/Employee.js')).Employee;
    try {
      EmployeeHoliday = (await import('../models/EmployeeHoliday.js')).EmployeeHoliday;
    } catch (e) {
      console.warn('EmployeeHoliday model not available:', e.message);
    }
    
    attendanceService = (await import('./attendanceService.js')).default;
    deductionService = (await import('./deductionService.js')).default;
    incentiveService = (await import('./incentiveService.js')).default;
    attendanceRuleService = (await import('./attendanceRuleService.js')).default;

    // Define associations directly here to ensure they exist for reporting queries
    if (!Deduction.associations.employee) {
      Deduction.belongsTo(Employee, { as: 'employee', foreignKey: 'employeeId' });
    }
    if (!Attendance.associations.employee) {
      Attendance.belongsTo(Employee, { as: 'employee', foreignKey: 'employeeId' });
    }
    if (!Incentive.associations.employee) {
      Incentive.belongsTo(Employee, { as: 'employee', foreignKey: 'employeeId' });
    }
  }
};

class AttendanceReportService {
  
  /**
   * Get comprehensive employee report
   */
  async getEmployeeReport(employeeId, month) {
    await loadDependencies();

    const [year, monthNum] = month.split('-').map(Number);
    const startDate = new Date(year, monthNum - 1, 1);
    const endDate = new Date(year, monthNum, 0);
    const startDateStr = toLocalDateString(startDate);
    const endDateStr = toLocalDateString(endDate);

    // Get employee info
    const employee = await Employee.findByPk(employeeId);
    if (!employee) {
      throw new Error('الموظف غير موجود');
    }

    // Get attendance records
    const attendanceRecords = await Attendance.findAll({
      where: {
        employeeId,
        date: { [Op.between]: [startDateStr, endDateStr] },
      },
      order: [['date', 'ASC']],
    });

    // Get deductions
    const deductions = await Deduction.findAll({
      where: {
        employeeId,
        date: { [Op.between]: [startDateStr, endDateStr] },
      },
      order: [['date', 'ASC']],
    });

    // Get incentives
    const incentives = await Incentive.findAll({
      where: { employeeId, month },
    });

    // Get grace balance
    const graceBalance = await MonthlyGraceBalance.findOne({
      where: { employeeId, month },
    });

    // Get holidays/leaves for this month
    let holidays = [];
    try {
      if (EmployeeHoliday) {
        holidays = await EmployeeHoliday.findAll({
          where: {
            employeeId,
            type: { [Op.ne]: 'weekly' },
            startDate: { [Op.between]: [startDateStr, endDateStr] },
          },
          order: [['startDate', 'ASC']],
        });
      }
    } catch (e) {
      console.warn('Could not fetch holidays:', e.message);
    }

    // Get service executions (commissions)
    const ServiceExecution = (await import('../models/ServiceExecution.js')).ServiceExecution;
    
    // Ensure full day coverage for DATE fields
    const queryEndDate = new Date(endDate);
    queryEndDate.setHours(23, 59, 59, 999);

    const serviceExecutions = await ServiceExecution.findAll({
      where: {
        employeeId,
        date: { [Op.between]: [startDate, queryEndDate] },
      },
    });

    const totalCommission = serviceExecutions.reduce((sum, s) => sum + (s.commissionAmount || 0), 0);
    // FIX BUG-019: Use fixedSalary (consistent with rest of system) with baseSalary as fallback
    const baseSalary = employee.fixedSalary || employee.baseSalary || 0;

    // Calculate summaries
    const attendanceSummary = {
      totalDays: attendanceRecords.length,
      presentDays: attendanceRecords.filter(r => r.status === 'present').length,
      lateDays: attendanceRecords.filter(r => r.status === 'late').length,
      absentDays: attendanceRecords.filter(r => r.status === 'absent').length,
      halfDays: attendanceRecords.filter(r => r.status === 'half-day').length,
      peakDaysWorked: attendanceRecords.filter(r => r.isPeakDay && r.status !== 'absent').length,
      totalLateMinutes: attendanceRecords.reduce((sum, r) => sum + r.lateMinutes, 0),
      totalOvertimeMinutes: attendanceRecords.reduce((sum, r) => sum + r.overtimeMinutes, 0),
      totalGraceUsed: attendanceRecords.reduce((sum, r) => sum + r.graceMinutesUsed, 0),
    };

    const deductionSummary = {
      totalAmount: deductions.filter(d => d.type !== 'withdrawal').reduce((sum, d) => sum + d.amount, 0),
      byType: {},
    };
    // FIX BUG-018: استبعاد السحب من byType أيضاً لتطابق totalAmount
    deductions.filter(d => d.type !== 'withdrawal').forEach(d => {
      const type = d.type || 'other';
      if (!deductionSummary.byType[type]) {
        deductionSummary.byType[type] = { count: 0, amount: 0 };
      }
      deductionSummary.byType[type].count++;
      deductionSummary.byType[type].amount += d.amount;
    });

    // ============================================
    // FIX BUG-027: حساب أهلية حوافز أيام الذروة وإنشاءها تلقائياً
    // يتم الحساب هنا حتى يكون جزء من تقرير الموظف (الصفحة الرئيسية)
    // ============================================
    const rules = await attendanceRuleService.getAll();
    const peakDaysReport = await this.getPeakDaysReportForEmployee(employeeId, month, rules);

    // حساب أهلية مكافأة الالتزام (حضور كل الأيام بدون غياب)
    const isEligibleCommitment = 
      attendanceSummary.absentDays === 0 && 
      attendanceSummary.totalDays > 0 &&
      attendanceSummary.totalLateMinutes <= (rules.commitmentMaxLateMinutes || 60);

    // إنشاء حافز الالتزام تلقائياً إذا استحقه الموظف
    if (isEligibleCommitment && attendanceSummary.totalDays >= 20) {
      const existingCommitment = await Incentive.findOne({
        where: { employeeId, month, type: 'commitment', isAutoCalculated: true }
      });
      if (!existingCommitment) {
        const commitmentAmount = rules.commitmentBonus || 500;
        await Incentive.create({
          employeeId,
          month,
          amount: commitmentAmount,
          type: 'commitment',
          description: `مكافأة الالتزام - حضور ${attendanceSummary.totalDays} يوم بدون غياب`,
          isAutoCalculated: true
        });
        console.log(`[Commitment] Auto-created commitment incentive for employee ${employeeId}: ${commitmentAmount} ج.م`);
      }
    }

    // إعادة جلب الحوافز بعد الإنشاء التلقائي (لتضمين الحوافز الجديدة في الحساب)
    const updatedIncentives = await Incentive.findAll({
      where: { employeeId, month },
    });

    const incentiveSummary = {
      totalAmount: updatedIncentives.reduce((sum, i) => sum + i.amount, 0),
      byType: {},
    };
    updatedIncentives.forEach(i => {
      const type = i.type || 'other';
      if (!incentiveSummary.byType[type]) {
          incentiveSummary.byType[type] = { amount: 0, count: 0 };
      }
      incentiveSummary.byType[type].amount += i.amount;
      incentiveSummary.byType[type].count++;
    });

    // Net Amount = Base + Commission + Incentives - Deductions
    const netAmount = baseSalary + totalCommission + incentiveSummary.totalAmount - deductionSummary.totalAmount;

    return {
      employee: employee.toJSON(),
      month,
      graceBalance: graceBalance ? graceBalance.toJSON() : null,
      attendance: {
        summary: attendanceSummary,
        records: attendanceRecords.map(r => r.toJSON()),
      },
      deductions: {
        summary: deductionSummary,
        records: deductions.map(d => d.toJSON()),
      },
      incentives: {
        summary: incentiveSummary,
        records: updatedIncentives.map(i => i.toJSON()),
      },
      peakDays: peakDaysReport,
      commitmentEligibility: { eligible: isEligibleCommitment },
      salary: {
        base: baseSalary,
        commission: totalCommission,
        serviceExecutions: serviceExecutions.map(s => s.toJSON())
      },
      holidays: holidays.map(h => h.toJSON()),
      netAmount,
    };
  }

  /**
   * Get monthly commitment report for all employees
   */
  async getMonthlyCommitmentReport(month) {
    await loadDependencies();

    const employees = await Employee.findAll({
      where: { isActive: true },
      order: [['name', 'ASC']],
    });

    const report = [];
    const rules = await attendanceRuleService.getAll();
    
    for (const employee of employees) {
      const empReport = await this.getEmployeeReport(employee.id, month);
      
      const isEligibleCommitment = 
        empReport.attendance.summary.absentDays === 0 && 
        empReport.attendance.summary.totalLateMinutes <= (rules.commitmentMaxLateMinutes || 60);

      const peakDaysReport = await this.getPeakDaysReportForEmployee(employee.id, month, rules);

      report.push({
        employee: employee.toJSON(),
        attendance: empReport.attendance.summary,
        deductions: empReport.deductions.summary,
        incentives: empReport.incentives.summary,
        commitmentEligibility: { eligible: isEligibleCommitment },
        peakDaysEligibility: { eligible: peakDaysReport.eligible },
        netAmount: empReport.netAmount,
      });
    }

    const totals = {
      totalEmployees: report.length,
      totalDeductions: report.reduce((sum, r) => sum + r.deductions.totalAmount, 0),
      totalIncentives: report.reduce((sum, r) => sum + r.incentives.totalAmount, 0),
      netAmount: report.reduce((sum, r) => sum + r.netAmount, 0),
      commitmentBonusCount: report.filter(r => r.commitmentEligibility.eligible).length,
      peakDaysBonusCount: report.filter(r => r.peakDaysEligibility.eligible).length,
    };

    return { month, employees: report, totals };
  }

  async getPeakDaysReportForEmployee(employeeId, month, rules) {
    await loadDependencies();
    
    const [year, monthNum] = month.split('-').map(Number);
    const startDate = new Date(year, monthNum - 1, 1);
    const endDate = new Date(year, monthNum, 0);
    const startDateStr = toLocalDateString(startDate);
    const endDateStr = toLocalDateString(endDate);

    // FIX BUG-025: توحيد القيمة الافتراضية مع attendanceService
    const peakDays = rules.peakDays || [0, 4, 5, 6]; 

    // FIX BUG-026: حساب أيام الذروة حتى اليوم فقط (لا نحسب أيام المستقبل)
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const effectiveEnd = endDate < today ? endDate : today;
    const effectiveEndStr = toLocalDateString(effectiveEnd);

    let totalPeakDaysUntilToday = 0;
    let totalPeakDaysInMonth = 0;
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      if (peakDays.includes(currentDate.getDay())) {
        totalPeakDaysInMonth++;
        if (currentDate <= effectiveEnd) {
          totalPeakDaysUntilToday++;
        }
      }
      currentDate.setDate(currentDate.getDate() + 1);
    }

    const peakAttendance = await Attendance.findAll({
        where: {
            employeeId,
            isPeakDay: true,
            date: { [Op.between]: [startDateStr, effectiveEndStr] },
            status: { [Op.ne]: 'absent' }
        }
    });
    
    const attendedCount = peakAttendance.length;
    
    // الموظف مؤهل إذا حضر كل أيام الذروة التي مرت حتى الآن
    const eligible = attendedCount >= totalPeakDaysUntilToday && totalPeakDaysUntilToday > 0;

    // تلقائياً: إنشاء حافز إذا حضر كل أيام الذروة اللي فاتت حتى دلوقتي
    // (يتم إنشاؤه فوراً ولا نستنى نهاية الشهر)
    const isMonthComplete = effectiveEnd >= endDate;
    const fullyEligible = isMonthComplete && attendedCount >= totalPeakDaysInMonth && totalPeakDaysInMonth > 0;
    
    if (eligible) {
      // التأكد من عدم وجود حافز مسجل مسبقاً
      const existingIncentive = await Incentive.findOne({
        where: {
          employeeId,
          month,
          type: 'peak-days',
          isAutoCalculated: true
        }
      });
      
      if (!existingIncentive) {
        const bonusAmount = rules.peakDaysBonus || 200;
        await Incentive.create({
          employeeId,
          month,
          amount: bonusAmount,
          type: 'peak-days',
          description: `مكافأة حضور جميع أيام الذروة (${attendedCount}/${totalPeakDaysUntilToday} يوم حتى الآن)`,
          isAutoCalculated: true
        });
        console.log(`[PeakDays] Auto-created peak-days incentive for employee ${employeeId}: ${bonusAmount} ج.م (${attendedCount}/${totalPeakDaysUntilToday} peak days attended)`);
      }
    } else {
      // إذا أصبح غير مؤهل (غاب يوم ذروة)، نحذف الحافز التلقائي إن وُجد
      const existingIncentive = await Incentive.findOne({
        where: {
          employeeId,
          month,
          type: 'peak-days',
          isAutoCalculated: true
        }
      });
      if (existingIncentive) {
        await existingIncentive.destroy();
        console.log(`[PeakDays] Removed peak-days incentive for employee ${employeeId} - no longer eligible`);
      }
    }
    
    return {
        total: totalPeakDaysInMonth,
        totalUntilToday: totalPeakDaysUntilToday,
        attended: attendedCount,
        eligible,
        fullyEligible
    };
  }

  /**
   * Get peak days report for a month
   */
  async getPeakDaysReport(month) {
    await loadDependencies();

    const [year, monthNum] = month.split('-').map(Number);
    const startDate = new Date(year, monthNum - 1, 1);
    const endDate = new Date(year, monthNum, 0);
    const startDateStr = toLocalDateString(startDate);
    const endDateStr = toLocalDateString(endDate);

    const rules = await attendanceRuleService.getAll();
    const peakDays = rules.peakDays || [0, 4, 5, 6];

    // FIX BUG-026: حساب أيام الذروة حتى اليوم فقط
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const effectiveEnd = endDate < today ? endDate : today;
    const effectiveEndStr = toLocalDateString(effectiveEnd);

    let totalPeakDays = 0;
    let totalPeakDaysUntilToday = 0;
    const peakDates = [];
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      if (peakDays.includes(currentDate.getDay())) {
        totalPeakDays++;
        peakDates.push(toLocalDateString(currentDate));
        if (currentDate <= effectiveEnd) {
          totalPeakDaysUntilToday++;
        }
      }
      currentDate.setDate(currentDate.getDate() + 1);
    }

    const peakAttendance = await Attendance.findAll({
      where: {
        isPeakDay: true,
        date: { [Op.between]: [startDateStr, effectiveEndStr] },
      },
      order: [['date', 'ASC']],
    });

    const employees = await Employee.findAll({
      where: { isActive: true },
    });

    const byEmployee = {};
    employees.forEach(emp => {
      byEmployee[emp.id] = {
        employee: emp.toJSON(),
        eligible: true,
        attended: 0,
        onTime: 0,
        late: 0,
        absent: totalPeakDaysUntilToday, // فقط الأيام اللي فاتت
        violations: [],
      };
    });

    peakAttendance.forEach(a => {
      const empId = a.employeeId;
      if (byEmployee[empId]) {
        byEmployee[empId].absent--;
        byEmployee[empId].attended++;
        
        if (a.lateMinutes > 0) {
          byEmployee[empId].late++;
          // التأخير في يوم ذروة لا يلغي الاستحقاق، فقط الغياب الكامل
          byEmployee[empId].violations.push({
            date: a.date,
            type: 'late',
            minutes: a.lateMinutes,
          });
        } else {
          byEmployee[empId].onTime++;
        }

        if (a.status === 'absent') {
          byEmployee[empId].eligible = false;
        }
      }
    });

    // الموظف غير مؤهل فقط إذا غاب يوم ذروة مضى فعلاً
    Object.values(byEmployee).forEach(emp => {
      if (emp.absent > 0) {
        emp.eligible = false;
      }
    });

    const eligibleCount = Object.values(byEmployee).filter(e => e.eligible).length;
    const bonusAmount = rules.peakDaysBonus || 200;

    return {
      month,
      totalPeakDays,
      totalPeakDaysUntilToday,
      peakDates,
      bonusAmount,
      eligibleCount,
      totalEmployees: employees.length,
      totalBonusAmount: eligibleCount * bonusAmount,
      byEmployee: Object.values(byEmployee),
    };
  }
}

export const attendanceReportService = new AttendanceReportService();
export default attendanceReportService;
