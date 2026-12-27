import { Op } from 'sequelize';

// Lazy loading for models to ensure database is connected
let Attendance, Employee, MonthlyGraceBalance, Deduction, AttendanceRule;
let attendanceRuleService, deductionService;

// Lazy loading guard
let loadingPromise = null;

const loadModels = async () => {
  if (Attendance) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const attendanceModule = await import('../models/Attendance.js');
    Attendance = attendanceModule.Attendance;
    
    const employeeModule = await import('../models/Employee.js');
    Employee = employeeModule.Employee;
    
    const graceModule = await import('../models/MonthlyGraceBalance.js');
    MonthlyGraceBalance = graceModule.MonthlyGraceBalance;
    
    const deductionModule = await import('../models/Deduction.js');
    Deduction = deductionModule.Deduction;
    
    const ruleModule = await import('../models/AttendanceRule.js');
    AttendanceRule = ruleModule.AttendanceRule;
    
    const ruleServiceModule = await import('./attendanceRuleService.js');
    attendanceRuleService = ruleServiceModule.default;
    
    const deductionServiceModule = await import('./deductionService.js');
    deductionService = deductionServiceModule.default;

    // Defined Associations
    // Check if not already associated to avoid errors if models persist
    if (!Attendance.associations.employee) {
        Attendance.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
    }
    if (!Employee.associations.attendances) {
        Employee.hasMany(Attendance, { foreignKey: 'employeeId', as: 'attendances' });
    }
    if (!Deduction.associations.employee) {
        Deduction.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
    }
    if (!MonthlyGraceBalance.associations.employee) {
        MonthlyGraceBalance.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
    }
  })();
  
  await loadingPromise;
};

/**
 * Helper to get local date (YYYY-MM-DD)
 * Uses en-CA format which conforms to ISO 8601 (YYYY-MM-DD) but respects local time
 */
const getLocalDate = (date = null) => {
    const d = date ? new Date(date) : new Date();
    return d.toLocaleDateString('en-CA');
};

const resolveAttendanceTimestamp = (value = null) => {
    const timestamp = value === null || value === undefined ? new Date() : new Date(value);
    if (Number.isNaN(timestamp.getTime())) {
        throw new Error('وقت حركة الحضور غير صالح');
    }
    return timestamp;
};

/**
 * ============================================
 * Helper: حساب تاريخ يوم العمل الفعلي
 * ============================================
 * 
 * لحل مشكلة عبور منتصف الليل:
 * - لو الشيفت يبدأ مساءً (مثلاً 20:00) والموظف سجل بعد منتصف الليل (00:30)
 *   فتاريخ العمل الفعلي هو أمس وليس اليوم
 * - القاعدة: لو بداية الشيفت >= 12:00 ظهراً والوقت الحالي < 06:00 صباحاً
 *   فيوم العمل هو أمس
 */
const getWorkDate = (now, shiftStartStr) => {
    const [shiftHours] = shiftStartStr.split(':').map(Number);
    
    // لو الشيفت مسائي (يبدأ بعد الظهر) والموظف سجل في الساعات الأولى من الصباح
    if (shiftHours >= 12 && now.getHours() < 6) {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        return getLocalDate(yesterday);
    }
    return getLocalDate(now);
};

/**
 * Helper: بناء وقت بداية الشيفت بناءً على يوم العمل الفعلي
 * يتعامل مع الشيفتات المسائية بشكل صحيح
 */
const buildShiftStartTime = (now, shiftStartStr, workDate) => {
    const [hours, minutes] = shiftStartStr.split(':').map(Number);
    const shiftStartTime = new Date(workDate + 'T00:00:00');
    shiftStartTime.setHours(hours, minutes, 0, 0);
    return shiftStartTime;
};

/**
 * Helper: بناء وقت نهاية الشيفت بناءً على وقت بداية الشيفت
 * لو نهاية الشيفت أقل من بدايته (مثل: بداية 20:00 ونهاية 04:00)
 * فيعني النهاية في اليوم التالي
 */
const buildShiftEndTime = (shiftStartStr, shiftEndStr, workDate) => {
    const [startH] = shiftStartStr.split(':').map(Number);
    const [endH, endM] = shiftEndStr.split(':').map(Number);
    
    const shiftEndTime = new Date(workDate + 'T00:00:00');
    shiftEndTime.setHours(endH, endM, 0, 0);
    
    // لو وقت النهاية أقل من وقت البداية → النهاية في اليوم التالي
    if (endH < startH) {
        shiftEndTime.setDate(shiftEndTime.getDate() + 1);
    }
    
    return shiftEndTime;
};

/**
 * ============================================
 * نظام الحضور والانصراف - Salonak Beauty Salon
 * ============================================
 * 
 * القواعد الأساسية:
 * 1. رصيد السماح الشهري: 120 دقيقة
 * 2. الحد اليومي للتأخير: 30 دقيقة
 * 3. نظام الشرائح التصاعدي (لو تجاوز 30 دقيقة)
 * 4. أيام الذروة: الخميس، الجمعة، السبت، الأحد
 * 
 */
class AttendanceService {
  
  /**
   * تسجيل الحضور
   * 
   * FIX BUG-001: يتعامل مع عبور منتصف الليل بشكل صحيح
   * FIX BUG-015: يتحقق من نوع الإجازة قبل تطبيق holiday_work
   */
  async checkIn(employeeId, eventTimestamp = null, sourceMetadata = {}) {
    await loadModels();
    
    const now = resolveAttendanceTimestamp(eventTimestamp);
    
    // جلب بيانات الموظف والقواعد
    const employee = await Employee.findByPk(employeeId);
    if (!employee) throw new Error('الموظف غير موجود');
    
    const rules = await attendanceRuleService.getAll();
    const shiftStartStr = employee.shiftStart || rules.officialCheckInTime || '11:00:00';
    
    // FIX BUG-001: حساب يوم العمل الفعلي (ليس بالضرورة اليوم)
    const workDate = getWorkDate(now, shiftStartStr);
    
    // التأكد من عدم تسجيل الحضور مسبقاً
    let attendance = await Attendance.findOne({
      where: { employeeId, date: workDate }
    });

    if (attendance && attendance.checkInTime) {
      throw new Error('الموظف سجل حضور بالفعل اليوم');
    }
    
    // Check if today is a holiday
    const holidayService = (await import('./employeeHolidayService.js')).default;
    const holidayStatus = await holidayService.isHolidayForEmployee(employeeId, workDate);
    
    let status = 'present';
    let lateMinutes = 0;
    let graceMinutesUsed = 0;
    let deduction = null;
    let deductionDetails = null;

    // Normal Work Day Logic
    if (!holidayStatus.isHoliday) {
      // FIX BUG-001: بناء وقت بداية الشيفت بناءً على يوم العمل الفعلي
      const shiftStartTime = buildShiftStartTime(now, shiftStartStr, workDate);

      // حساب دقائق التأخير
      if (now > shiftStartTime) {
        const diffMs = now - shiftStartTime;
        lateMinutes = Math.floor(diffMs / 60000);
      }

      // منطق السماح والخصم
      if (lateMinutes > 0) {
        const currentMonth = workDate.slice(0, 7);
        let graceBalance = await this.getOrCreateGraceBalance(employeeId, currentMonth, rules);
        
        const dailyMaxLate = parseInt(rules.dailyMaxLateMinutes || 30);
        
        if (lateMinutes <= dailyMaxLate) {
          // ✅ التأخير ضمن الحد اليومي - استخدم من رصيد السماح
          if (graceBalance.remainingMinutes > 0) {
            console.log(`[CheckIn] Grace Balance found: Total=${graceBalance.totalMinutes}, Remaining=${graceBalance.remainingMinutes}, Late=${lateMinutes}`);
            
            const usableGrace = Math.min(lateMinutes, graceBalance.remainingMinutes);
            graceMinutesUsed = usableGrace;
            
            const newUsed = parseInt(graceBalance.usedMinutes || 0) + usableGrace;
            const newRemaining = parseInt(graceBalance.remainingMinutes || 0) - usableGrace;
            
            console.log(`[CheckIn] Updating Grace Balance: Used ${newUsed}, Remaining ${newRemaining}`);
            
            await graceBalance.update({
              usedMinutes: newUsed,
              remainingMinutes: newRemaining
            });
            
            // الباقي بعد السماح يُخصم بنظام الدقيقة = دقيقتين
            const remainingLate = lateMinutes - usableGrace;
            if (remainingLate > 0) {
              deductionDetails = this.calculateSimpleDeduction(remainingLate, rules);
              deduction = await this.createDeduction(employeeId, deductionDetails, employee, workDate);
            }
          } else {
            // لا يوجد رصيد سماح - الدقيقة = دقيقتين
            deductionDetails = this.calculateSimpleDeduction(lateMinutes, rules);
            deduction = await this.createDeduction(employeeId, deductionDetails, employee, workDate);
          }
        } else {
          // ❌ تجاوز الحد اليومي (أكثر من 30 دقيقة) - نظام الشرائح التصاعدي
          deductionDetails = this.calculateProgressiveDeduction(lateMinutes, rules);
          deduction = await this.createDeduction(employeeId, deductionDetails, employee, workDate);
        }
      }
      
      status = this.determineStatus(lateMinutes, deductionDetails);

    } else {
      // Holiday Work Logic
      // FIX BUG-015: التحقق من نوع الإجازة - فقط إجازات weekly و official تستحق مضاعفة
      console.log(`[CheckIn] Employee ${employeeId} working on holiday: ${holidayStatus.dayName || holidayStatus.reason}`);
      
      if (holidayStatus.type === 'unpaid') {
        // إجازة بدون مرتب - لا يستحق أجر مضاعف
        status = 'present';
        console.log(`[CheckIn] Unpaid leave - no double pay`);
      } else if (holidayStatus.type === 'sick') {
        // إجازة مرضية - يعامل كيوم عادي
        status = 'present';
        console.log(`[CheckIn] Sick leave - treating as regular work day`);
      } else {
        // إجازة أسبوعية أو رسمية - الساعة بساعتين
        status = 'holiday_work';
      }
    }

    // تحديد إذا كان يوم ذروة
    const isPeakDay = await this.isPeakDay(workDate);
    
    // إنشاء أو تحديث سجل الحضور
    if (attendance) {
      attendance = await attendance.update({
        checkInTime: now,
        checkInSource: sourceMetadata.source || 'manual',
        checkInSourceEventId: sourceMetadata.sourceEventId || null,
        status,
        lateMinutes,
        graceMinutesUsed,
        isPeakDay
      });
    } else {
      attendance = await Attendance.create({
        employeeId,
        date: workDate,
        checkInTime: now,
        checkInSource: sourceMetadata.source || 'manual',
        checkInSourceEventId: sourceMetadata.sourceEventId || null,
        status,
        lateMinutes,
        graceMinutesUsed,
        isPeakDay
      });
    }

    // ربط الخصم بسجل الحضور
    if (deduction) {
      await deduction.update({ attendanceId: attendance.id });
    }

    // جلب رصيد السماح المحدث
    const updatedGraceBalance = await this.getGraceBalance(employeeId);

    return {
      attendance: attendance.toJSON(),
      lateMinutes,
      graceMinutesUsed,
      graceBalance: updatedGraceBalance,
      deduction: deduction ? deduction.toJSON() : null,
      deductionDetails,
      isPeakDay
    };
  }



  /**
   * حساب الخصم البسيط (الدقيقة = دقيقتين)
   * يُستخدم عندما يكون التأخير ضمن الحد اليومي لكن رصيد السماح نفذ
   */
  calculateSimpleDeduction(minutes, rules) {
    const multiplier = rules.lateDeductionMultiplier || 2;
    return {
      type: 'late',
      originalMinutes: minutes,
      effectiveMinutes: minutes * multiplier,
      reason: `خصم تأخير ${minutes} دقيقة × ${multiplier} = ${minutes * multiplier} دقيقة`,
      explanation: `نظام الدقيقة بدقيقتين (رصيد السماح نفذ)`,
      tier: 'simple'
    };
  }

  /**
   * ============================================
   * نظام الشرائح التصاعدي للخصم
   * ============================================
   * 
   * 🔴 الدقيقة 31: خصم ساعة كاملة (عقوبة كسر الحد اليومي)
   * 🔴 من 32 إلى 60: كل دقيقة = دقيقتين
   * 🔴 من 61 إلى 90: خصم نصف يوم (5 ساعات)
   * 🔴 أكثر من 90: غياب = خصم يوم كامل
   */
  calculateProgressiveDeduction(lateMinutes, rules) {
    const workingHoursPerDay = rules.workingHoursPerDay || 10;
    const hourInMinutes = 60;
    const halfDayMinutes = (workingHoursPerDay / 2) * 60; // 5 ساعات = 300 دقيقة
    const fullDayMinutes = workingHoursPerDay * 60; // 10 ساعات = 600 دقيقة
    
    let effectiveMinutes = 0;
    let reason = '';
    let explanation = '';
    let tier = '';
    let isFullDayDeduction = false;
    let isHalfDayDeduction = false;

    if (lateMinutes > 90) {
      // ❌ أكثر من 90 دقيقة = غياب = يوم كامل
      effectiveMinutes = fullDayMinutes;
      reason = `غياب (تأخير ${lateMinutes} دقيقة - أكثر من 90)`;
      explanation = `تجاوز 90 دقيقة يُعتبر غياب ويُخصم يوم كامل`;
      tier = 'absent';
      isFullDayDeduction = true;
      
    } else if (lateMinutes >= 61) {
      // ❌ من 61 إلى 90 دقيقة = نصف يوم
      effectiveMinutes = halfDayMinutes;
      reason = `خصم نصف يوم (تأخير ${lateMinutes} دقيقة)`;
      explanation = `التأخير من 61 إلى 90 دقيقة = خصم 5 ساعات`;
      tier = 'half-day';
      isHalfDayDeduction = true;
      
    } else if (lateMinutes >= 32) {
      // ❌ من 32 إلى 60 دقيقة = ساعة عقوبة + الباقي × 2
      const penaltyMinutes = hourInMinutes; // ساعة عقوبة لكسر الحد
      const extraMinutes = lateMinutes - 31; // الدقائق الإضافية بعد الـ 31
      const extraDeduction = extraMinutes * 2;
      effectiveMinutes = penaltyMinutes + extraDeduction;
      reason = `خصم ساعة عقوبة + ${extraMinutes} دقيقة × 2 = ${effectiveMinutes} دقيقة`;
      explanation = `كسر حاجز الـ 30 دقيقة = ساعة عقوبة، ثم كل دقيقة إضافية بدقيقتين`;
      tier = 'progressive';
      
    } else if (lateMinutes === 31) {
      // ❌ الدقيقة 31 فقط = ساعة كاملة عقوبة
      effectiveMinutes = hourInMinutes;
      reason = `خصم ساعة كاملة (تجاوز الحد اليومي بدقيقة)`;
      explanation = `كسر حاجز الـ 30 دقيقة = خصم ساعة كاملة كعقوبة`;
      tier = 'penalty-hour';
    }

    return {
      type: isFullDayDeduction ? 'absent' : (isHalfDayDeduction ? 'half-day' : 'late'),
      originalMinutes: lateMinutes,
      effectiveMinutes,
      reason,
      explanation,
      tier,
      isFullDayDeduction,
      isHalfDayDeduction
    };
  }

  /**
   * حساب قيمة الخصم المالية بناءً على الموظف والتفاصيل
   */
  _calculateDeductionMoney(employee, details, rules) {
    let moneyAmount = 0;
    const dailyRate = employee.deductionFullDayValue && employee.deductionFullDayValue > 0
      ? employee.deductionFullDayValue
      : 0;

    // 2. إذا كان غياب أو غياب ذروة أو خصم يوم كامل
    if (details.type === 'absent' || details.type === 'peak-absent' || details.isFullDayDeduction) {
       let multiplier = details.amountMultiplier || 1;
       
       // إذا لم يحدد المضاعف وكان النوع غياب ذروة
       if (details.type === 'peak-absent' && !details.amountMultiplier) {
          multiplier = rules.absentPeakDayPenalty || 3;
       }
       
       moneyAmount = dailyRate * multiplier;
    } 
    else if (details.isHalfDayDeduction || details.type === 'half-day' || details.amountMultiplier === 0.5) {
      moneyAmount = employee.deductionHalfDayValue && employee.deductionHalfDayValue > 0
        ? employee.deductionHalfDayValue
        : 0;
    } else {
      // 3. خصم بالدقائق
      const effectiveMinutes = details.effectiveMinutes || details.minutes || 0;
      if (dailyRate > 0) {
        const workingHours = rules.workingHoursPerDay || 10;
        const minuteRate = dailyRate / (workingHours * 60);
        moneyAmount = effectiveMinutes * minuteRate;
      }
    }

    return Math.ceil(moneyAmount);
  }

  /**
   * إنشاء سجل الخصم في قاعدة البيانات
   * FIX BUG-005: يستخدم تاريخ يوم العمل وليس تاريخ اليوم
   */
  async createDeduction(employeeId, details, employee, date = null) {
    await loadModels();
    
    const rules = await attendanceRuleService.getAll();
    const moneyAmount = this._calculateDeductionMoney(employee, details, rules);
    
    // FIX BUG-005: استخدام التاريخ الممرر (يوم العمل) بدل getLocalDate()
    const deductionDate = date || getLocalDate();

    return await Deduction.create({
      employeeId,
      date: deductionDate,
      amount: moneyAmount,
      reason: details.reason,
      type: details.type,
      lateMinutes: details.originalMinutes,
      isAutoCalculated: true,
      ruleApplied: JSON.stringify(details)
    });
  }

  /**
   * تحديد حالة الحضور
   */
  determineStatus(lateMinutes, deductionDetails) {
    if (!deductionDetails) {
      return lateMinutes > 0 ? 'late' : 'present';
    }
    
    if (deductionDetails.isFullDayDeduction) {
      return 'absent';
    }
    
    if (deductionDetails.isHalfDayDeduction) {
      return 'half-day';
    }
    
    return lateMinutes > 0 ? 'late' : 'present';
  }

  /**
   * الحصول على أو إنشاء رصيد السماح الشهري
   */
  async getOrCreateGraceBalance(employeeId, month, rules) {
    await loadModels();
    
    let graceBalance = await MonthlyGraceBalance.findOne({
      where: { employeeId, month }
    });

    if (!graceBalance) {
      graceBalance = await MonthlyGraceBalance.create({
        employeeId,
        month,
        totalMinutes: rules.monthlyGraceMinutes || 120,
        remainingMinutes: rules.monthlyGraceMinutes || 120,
        usedMinutes: 0
      });
    }

    return graceBalance;
  }

  /**
   * Single domain entry point for an external attendance source.
   * The first event for a work date is check-in, the second closes it, and
   * later punches are retained by the source adapter without changing payroll.
   */
  async processAttendanceEvent(employeeId, eventTimestamp, sourceMetadata = {}) {
    await loadModels();

    const timestamp = resolveAttendanceTimestamp(eventTimestamp);
    const employee = await Employee.findByPk(employeeId);
    if (!employee) throw new Error('الموظف غير موجود');

    const rules = await attendanceRuleService.getAll();
    const shiftStart = employee.shiftStart || rules.officialCheckInTime || '11:00:00';
    const workDate = getWorkDate(timestamp, shiftStart);

    // A shift can cross midnight, so a recent open record wins over the calendar day.
    const maxShiftMs = Number(rules.maxShiftHours || 16) * 3600000;
    const openShift = await Attendance.findOne({
      where: {
        employeeId,
        checkOutTime: null,
        checkInTime: {
          [Op.gte]: new Date(timestamp.getTime() - maxShiftMs),
          [Op.lte]: timestamp,
        },
      },
      order: [['checkInTime', 'DESC']],
    });
    const attendance = openShift
      || await Attendance.findOne({ where: { employeeId, date: workDate } });

    if (attendance?.checkInTime
      && new Date(attendance.checkInTime).getTime() === timestamp.getTime()) {
      return {
        action: 'check_in',
        replayed: true,
        attendance: attendance.toJSON(),
      };
    }

    if (attendance?.checkOutTime
      && new Date(attendance.checkOutTime).getTime() === timestamp.getTime()) {
      return {
        action: 'check_out',
        replayed: true,
        attendance: attendance.toJSON(),
      };
    }

    if (!attendance?.checkInTime) {
      const result = await this.checkIn(employeeId, timestamp, sourceMetadata);
      return { action: 'check_in', replayed: false, ...result };
    }

    if (!attendance.checkOutTime) {
      if (timestamp.getTime() <= new Date(attendance.checkInTime).getTime()) {
        return {
          action: 'ignored',
          reason: 'event_not_after_check_in',
          attendance: attendance.toJSON(),
        };
      }
      // A second touch shortly after arriving is not a departure.
      const minGapMs = Number(rules.minCheckoutGapMinutes ?? 120) * 60000;
      if (timestamp.getTime() - new Date(attendance.checkInTime).getTime() < minGapMs) {
        return {
          action: 'ignored',
          reason: 'too_soon_after_check_in',
          attendance: attendance.toJSON(),
        };
      }
      const result = await this.checkOut(employeeId, timestamp, attendance.id, sourceMetadata);
      return { action: 'check_out', replayed: false, ...result };
    }

    return {
      action: 'ignored',
      reason: 'attendance_already_closed',
      attendance: attendance.toJSON(),
    };
  }

  /**
   * تسجيل الانصراف
   * 
   * FIX BUG-002: حساب الإضافي بشكل صحيح عند عبور منتصف الليل
   * FIX BUG-003: البحث عن آخر سجل حضور مفتوح (بدون checkOut)
   * FIX BUG-005: استخدام تاريخ الحضور للخصم وليس تاريخ الانصراف
   * FIX BUG-007: التحقق من خصومات checkIn قبل إضافة خصومات الانصراف
   */
  async checkOut(employeeId, eventTimestamp = null, expectedAttendanceId = null, sourceMetadata = {}) {
    await loadModels();
    
    const now = resolveAttendanceTimestamp(eventTimestamp);

    // FIX BUG-003: البحث عن آخر سجل حضور مفتوح (بدون checkOut) بدل البحث بتاريخ اليوم فقط
    const openAttendanceWhere = {
        employeeId, 
        checkInTime: { [Op.ne]: null },
        checkOutTime: null 
    };
    if (expectedAttendanceId) openAttendanceWhere.id = expectedAttendanceId;

    let attendance = await Attendance.findOne({
      where: openAttendanceWhere,
      order: [['date', 'DESC']]
    });

    if (!attendance || !attendance.checkInTime) {
      throw new Error('يجب تسجيل الحضور أولاً');
    }

    const employee = await Employee.findByPk(employeeId);
    const rules = await attendanceRuleService.getAll();
    const checkInTime = new Date(attendance.checkInTime);
    
    // FIX BUG-005: استخدام تاريخ الحضور للخصومات
    const attendanceDate = attendance.date;
    
    // FIX BUG-002: بناء وقت نهاية الشيفت بشكل صحيح
    const shiftStartStr = employee.shiftStart || rules.officialCheckInTime || '11:00:00';
    const shiftEndStr = employee.shiftEnd || rules.overtimeStartTime || '21:00:00';
    const shiftEndTime = buildShiftEndTime(shiftStartStr, shiftEndStr, attendanceDate);

    // حساب الإضافي (الفرق بين الانصراف الفعلي ووقت نهاية الشيفت)
    let overtimeMinutes = 0;
    if (now > shiftEndTime) {
      const diffMs = now - shiftEndTime;
      overtimeMinutes = Math.floor(diffMs / 60000);
    }
    
    // ============================================
    // حساب ساعات العمل والخصومات (الانصراف المبكر / نصف يوم)
    // ============================================
    
    const workedMs = now - checkInTime;
    const workedMinutes = Math.floor(workedMs / 60000);
    const workedHours = workedMinutes / 60;
    
    let earlyDepartureMinutes = 0;
    let status = attendance.status; // Keep existing status if no change
    let deductionDetails = null;

    if (status === 'holiday_work') {
      // إجازة: الساعة بساعتين (Overtime = Worked * 2) ولا غياب ولا انصراف مبكر
      earlyDepartureMinutes = 0;
      overtimeMinutes = workedMinutes * 2;
      
      // حساب قيمة الساعات وإضافتها لتسويات المرتب
      const workingHoursPerDay = rules.workingHoursPerDay || 10;
      let hourlyRate = 0;
      if (employee.deductionFullDayValue && employee.deductionFullDayValue > 0) {
          hourlyRate = employee.deductionFullDayValue / workingHoursPerDay;
      }
      
      const bonusAmount = Math.ceil(workedHours * hourlyRate * 2);

      const SalaryAdjustment = (await import('../models/SalaryAdjustment.js')).SalaryAdjustment;
      await SalaryAdjustment.create({
        employeeId,
        date: attendanceDate, // FIX BUG-005: استخدام تاريخ الحضور
        month: attendanceDate.slice(0, 7),
        amount: bonusAmount,
        type: 'bonus',
        reason: `عمل في يوم إجازة - ${workedHours.toFixed(1)} ساعة (مضاعفة الساعات)`,
        isAutoCalculated: true,
      });
    } else {
      if (now < shiftEndTime) {
        earlyDepartureMinutes = Math.floor((shiftEndTime - now) / 60000);
      }

      // FIX BUG-007: التحقق من خصومات checkIn قبل تطبيق خصومات الانصراف
      // لو الموظف تم تسجيله غياب أو نصف يوم عند الحضور، لا نطبق خصم إضافي عند الانصراف
      const existingCheckInDeductions = await Deduction.findAll({
        where: { 
          attendanceId: attendance.id, 
          isAutoCalculated: true 
        }
      });
      
      const hasAbsentDeduction = existingCheckInDeductions.some(d => d.type === 'absent' || d.type === 'peak-absent');
      const hasHalfDayDeduction = existingCheckInDeductions.some(d => d.type === 'half-day');

      // FIX BUG-016: لو الموظف مسجل غياب من checkIn، لا نطبق خصم إضافي
      if (hasAbsentDeduction) {
        // موظف مسجل غياب من التأخير، لا حاجة لخصم إضافي
        console.log(`[CheckOut] Employee already marked absent from checkIn - skipping checkout deductions`);
      } else {
        // 1. قاعدة النصف يوم (الأولوية القصوى حسب طلب المستخدم)
        const halfDayThreshold = rules.halfDayWorkThresholdHours || 5; 
        if (workedHours <= halfDayThreshold) {
          // FIX BUG-007: لو الموظف عنده خصم نصف يوم من التأخير، لا نخصم نصف يوم تاني
          if (hasHalfDayDeduction) {
            console.log(`[CheckOut] Employee already has half-day deduction from checkIn - skipping`);
          } else {
            status = 'half-day';
            
            // لو عنده خصم تأخير عادي، نحذفه ونستبدله بخصم نصف يوم (الأشمل)
            if (existingCheckInDeductions.length > 0) {
              console.log(`[CheckOut] Replacing checkIn late deductions with half-day deduction`);
              for (const oldDed of existingCheckInDeductions) {
                await oldDed.destroy();
              }
            }

            deductionDetails = {
              type: 'half-day',
              amountMultiplier: 0.5,
              reason: `خصم نصف يوم (عمل ${Math.floor(workedHours)} ساعة و ${workedMinutes % 60} دقيقة)`,
              tier: 'half-day-work'
            };
          }
          
        } else if (earlyDepartureMinutes > 0) {
          // 2. قواعد الانصراف المبكر
          const graceMinutes = rules.earlyDepartureGraceMinutes || 15;
          
          if (earlyDepartureMinutes > graceMinutes) {
            const severeThreshold = rules.earlyDepartureSeverePenaltyThresholdMinutes || 300;
            const fullDayThreshold = rules.earlyDepartureFullDayPenaltyThresholdMinutes || 180;
            
            if (earlyDepartureMinutes >= severeThreshold) {
              const penaltyDays = rules.earlyDepartureSeverePenaltyDays || 2;
              deductionDetails = {
                type: 'absent',
                amountMultiplier: penaltyDays,
                reason: `خصم مشدد (${penaltyDays} يوم) لانصراف مبكر ${earlyDepartureMinutes} دقيقة`,
                tier: 'severe-early'
              };
              status = 'absent';
              
            } else if (earlyDepartureMinutes >= fullDayThreshold) {
              deductionDetails = {
                type: 'absent',
                amountMultiplier: 1.0,
                reason: `خصم يوم كامل لانصراف مبكر ${earlyDepartureMinutes} دقيقة`,
                tier: 'full-day-early'
              };
              status = 'absent';
              
            } else {
              const multiplier = rules.earlyDepartureDeductionMultiplier || 1.5;
              const effectiveMinutes = earlyDepartureMinutes * multiplier;
              deductionDetails = {
                type: 'early',
                minutes: effectiveMinutes,
                reason: `انصراف مبكر ${earlyDepartureMinutes} دقيقة × ${multiplier}`,
                tier: 'minutes-early'
              };
            }
          }
        }
      }
    }

    // تطبيق الخصم إذا وجد
    if (deductionDetails) {
      const moneyAmount = this._calculateDeductionMoney(employee, deductionDetails, rules);

      await Deduction.create({
        employeeId,
        date: attendanceDate, // FIX BUG-005: استخدام تاريخ الحضور
        amount: moneyAmount,
        reason: deductionDetails.reason,
        type: deductionDetails.type === 'early' ? 'other' : deductionDetails.type,
        isAutoCalculated: true,
        attendanceId: attendance.id
      });
    }


    // Update Attendance
    const updateData = {
      checkOutTime: now,
      checkOutSource: sourceMetadata.source || 'manual',
      checkOutSourceEventId: sourceMetadata.sourceEventId || null,
      overtimeMinutes,
      status,
      earlyDepartureMinutes
    };

    await attendance.update(updateData);

    return {
      attendance: attendance.toJSON(),
      overtimeMinutes,
      earlyDepartureMinutes,
      status,
      deduction: deductionDetails
    };
  }
  /**
   * التحقق إذا كان يوم ذروة
   * أيام الذروة: الخميس (4)، الجمعة (5)، السبت (6)، الأحد (0)
   * 
   * FIX BUG-006: يستخدم التاريخ المحلي بدل UTC
   */
  async isPeakDay(date) {
    await loadModels();
    
    // FIX BUG-006: Parse date as local, not UTC
    // new Date("2026-01-05") parses as UTC. Adding T00:00:00 makes it local.
    let d;
    if (typeof date === 'string' && date.length === 10) {
      // YYYY-MM-DD format: parse as local time
      const [year, month, day] = date.split('-').map(Number);
      d = new Date(year, month - 1, day);
    } else {
      d = new Date(date);
    }
    
    const dayOfWeek = d.getDay();
    const rules = await attendanceRuleService.getAll();
    // Default: Thu=4, Fri=5, Sat=6, Sun=0
    const peakDays = rules.peakDays || [0, 4, 5, 6];
    return peakDays.includes(dayOfWeek);
  }

  /**
   * حالة اليوم الحالي
   */
  async getTodayStatus() {
    await loadModels();
    
    const today = getLocalDate();
    console.log('[AttendanceService] getTodayStatus - Date:', today);
    
    const isPeak = await this.isPeakDay(today);
    console.log('[AttendanceService] getTodayStatus - isPeakDay:', isPeak);
    
    const records = await Attendance.findAll({
      where: { date: today },
      include: [{ model: Employee, as: 'employee' }]
    });
    
    console.log('[AttendanceService] getTodayStatus - Found records:', records.length);
    records.forEach(r => {
      console.log(`  - Employee ${r.employeeId}: CheckIn=${r.checkInTime}, CheckOut=${r.checkOutTime}`);
    });
    
    const result = {
      date: today,
      isPeakDay: isPeak,
      records: records.map(r => r.toJSON())
    };
    
    console.log('[AttendanceService] getTodayStatus - Returning:', JSON.stringify(result, null, 2));
    
    return result;
  }
  
  /**
   * جلب سجلات الحضور لموظف معين
   */
  async getByEmployee(employeeId, filters = {}) {
    await loadModels();
    
    const where = { employeeId };
    if (filters.startDate && filters.endDate) {
      where.date = { [Op.between]: [filters.startDate, filters.endDate] };
    }
    const records = await Attendance.findAll({ where, order: [['date', 'DESC']] });
    return records.map(r => r.toJSON());
  }



  /**
   * جلب رصيد السماح الشهري
   */
  async getGraceBalance(employeeId, month) {
    await loadModels();
    
    if (!month) {
      const now = new Date();
      month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }
    
    let balance = await MonthlyGraceBalance.findOne({
      where: { employeeId, month }
    });

    if (!balance) {
      const rules = await attendanceRuleService.getAll();
      return {
        employeeId,
        month,
        totalMinutes: rules.monthlyGraceMinutes || 120,
        usedMinutes: 0,
        remainingMinutes: rules.monthlyGraceMinutes || 120
      };
    }

    return balance.toJSON();
  }

  /**
   * تعديل سجل حضور (للأدمن فقط)
   */
  async updateAttendance(attendanceId, updates, adminId) {
    await loadModels();
    
    const attendance = await Attendance.findByPk(attendanceId);
    if (!attendance) throw new Error('سجل الحضور غير موجود');
    
    const employee = await Employee.findByPk(attendance.employeeId);
    const rules = await attendanceRuleService.getAll();
    
    // حفظ القيم القديمة للمقارنة
    const oldCheckIn = attendance.checkInTime;
    const oldCheckOut = attendance.checkOutTime;
    
    // تحديث السجل
    await attendance.update(updates);
    
    // إذا تم تعديل وقت الحضور، أعد حساب الخصومات
    if (updates.checkInTime && updates.checkInTime !== oldCheckIn) {
      await this.recalculateDeductions(attendance, employee, rules);
    }
    
    // FIX BUG-023: إذا تم تعديل checkOutTime أيضاً، نحسب الانصراف المبكر
    if (updates.checkOutTime && updates.checkOutTime !== oldCheckOut) {
      await this.recalculateCheckoutDeductions(attendance, employee, rules);
    }
    
    return attendance.toJSON();
  }

  /**
   * حذف سجل حضور
   * يقوم بإرجاع رصيد السماح وحذف الخصومات المرتبطة
   */
  async deleteAttendance(attendanceId) {
    await loadModels();
    
    const attendance = await Attendance.findByPk(attendanceId);
    if (!attendance) throw new Error('سجل الحضور غير موجود');
    
    // 1. استرجاع رصيد السماح المستخدم (Rollback)
    if (attendance.graceMinutesUsed > 0) {
      const month = attendance.date.slice(0, 7); // YYYY-MM
      const graceBalance = await MonthlyGraceBalance.findOne({
        where: { employeeId: attendance.employeeId, month }
      });
      
      if (graceBalance) {
        console.log(`[Delete] Rolling back ${attendance.graceMinutesUsed} grace minutes`);
        const newUsed = Math.max(0, graceBalance.usedMinutes - attendance.graceMinutesUsed);
        const newRemaining = Math.min(graceBalance.totalMinutes, graceBalance.remainingMinutes + attendance.graceMinutesUsed);
        
        await graceBalance.update({
          usedMinutes: newUsed,
          remainingMinutes: newRemaining
        });
      }
    }
    
    // 2. حذف الخصومات المرتبطة
    await Deduction.destroy({
      where: { attendanceId: attendance.id }
    });
    
    // 3. حذف السجل
    await attendance.destroy();
    return true;
  }

  /**
   * إعادة حساب الخصومات بعد تعديل وقت الحضور
   * يقوم بإرجاع رصيد السماح المستخدم سابقاً ثم تطبيق القواعد من جديد
   */
  async recalculateDeductions(attendance, employee, rules) {
    await loadModels();
    
    // 1. استرجاع رصيد السماح المستخدم في هذا السجل (Rollback)
    if (attendance.graceMinutesUsed > 0) {
      const month = attendance.date.slice(0, 7); // YYYY-MM
      const graceBalance = await MonthlyGraceBalance.findOne({ 
        where: { employeeId: employee.id, month } 
      });
      
      if (graceBalance) {
        console.log(`[Recalculate] Rolling back ${attendance.graceMinutesUsed} grace minutes`);
        const newUsed = Math.max(0, graceBalance.usedMinutes - attendance.graceMinutesUsed);
        const newRemaining = Math.min(graceBalance.totalMinutes, graceBalance.remainingMinutes + attendance.graceMinutesUsed);
        
        await graceBalance.update({
          usedMinutes: newUsed,
          remainingMinutes: newRemaining
        });
      }
    }

    // 2. حذف الخصومات الآلية القديمة (فقط خاصة بالتأخير من checkIn)
    await Deduction.destroy({
      where: { 
        attendanceId: attendance.id,
        isAutoCalculated: true,
        type: { [Op.in]: ['late', 'absent', 'half-day'] } // لا نحذف خصومات الانصراف المبكر
      }
    });

    // 3. حساب التأخير الجديد
    const checkInTime = new Date(attendance.checkInTime);
    
    const shiftStartStr = employee.shiftStart || rules.officialCheckInTime || '11:00:00';
    const shiftStartTime = buildShiftStartTime(checkInTime, shiftStartStr, attendance.date);
    
    let lateMinutes = 0;
    if (checkInTime > shiftStartTime) {
      const diffMs = checkInTime - shiftStartTime;
      lateMinutes = Math.floor(diffMs / 60000);
    }
    
    console.log(`[Recalculate] New Late Minutes: ${lateMinutes}`);

    // 4. تطبيق القواعد الجديدة (Grace & Deduction)
    let graceMinutesUsed = 0;
    let deductionDetails = null;
    let deduction = null;
    const dailyMaxLate = parseInt(rules.dailyMaxLateMinutes || 30);

    if (lateMinutes > 0) {
      if (lateMinutes <= dailyMaxLate) {
        // محاولة استخدام رصيد السماح
        const month = attendance.date.slice(0, 7);
        let graceBalance = await MonthlyGraceBalance.findOne({ 
          where: { employeeId: employee.id, month } 
        });

        if (!graceBalance) {
           graceBalance = await MonthlyGraceBalance.create({
            employeeId: employee.id,
            month,
            totalMinutes: rules.monthlyGraceMinutes || 120,
            remainingMinutes: rules.monthlyGraceMinutes || 120,
            usedMinutes: 0
           });
        }

        if (graceBalance.remainingMinutes > 0) {
          const usableGrace = Math.min(lateMinutes, graceBalance.remainingMinutes);
          graceMinutesUsed = usableGrace;
          
          console.log(`[Recalculate] Applying new grace: ${usableGrace}`);
          
          await graceBalance.update({
            usedMinutes: graceBalance.usedMinutes + usableGrace,
            remainingMinutes: graceBalance.remainingMinutes - usableGrace
          });
          
          const remainingLate = lateMinutes - usableGrace;
          if (remainingLate > 0) {
            deductionDetails = this.calculateSimpleDeduction(remainingLate, rules);
            deduction = await this.createDeduction(employee.id, deductionDetails, employee, attendance.date);
          }
        } else {
          // الرصيد صفر
          deductionDetails = this.calculateSimpleDeduction(lateMinutes, rules);
          deduction = await this.createDeduction(employee.id, deductionDetails, employee, attendance.date);
        }
      } else {
        // تجاوز الحد اليومي
        deductionDetails = this.calculateProgressiveDeduction(lateMinutes, rules);
        deduction = await this.createDeduction(employee.id, deductionDetails, employee, attendance.date);
      }
    }

    // 5. ربط الخصم وتحديث السجل
    if (deduction) {
      await deduction.update({ attendanceId: attendance.id });
    }

    const status = this.determineStatus(lateMinutes, deductionDetails);
    
    await attendance.update({
      lateMinutes,
      graceMinutesUsed,
      status
    });
  }

  /**
   * FIX BUG-023: إعادة حساب خصومات الانصراف المبكر
   * يُستدعى عند تعديل checkOutTime من الأدمن
   */
  async recalculateCheckoutDeductions(attendance, employee, rules) {
    await loadModels();

    // حذف خصومات الانصراف المبكر القديمة
    await Deduction.destroy({
      where: {
        attendanceId: attendance.id,
        isAutoCalculated: true,
        type: { [Op.in]: ['other'] }, // خصومات الانصراف المبكر مخزنة بنوع 'other'
        reason: { [Op.like]: '%انصراف مبكر%' }
      }
    });

    if (!attendance.checkOutTime || !attendance.checkInTime) return;

    const checkInTime = new Date(attendance.checkInTime);
    const checkOutTime = new Date(attendance.checkOutTime);
    
    const shiftStartStr = employee.shiftStart || rules.officialCheckInTime || '11:00:00';
    const shiftEndStr = employee.shiftEnd || rules.overtimeStartTime || '21:00:00';
    const shiftEndTime = buildShiftEndTime(shiftStartStr, shiftEndStr, attendance.date);

    const workedMs = checkOutTime - checkInTime;
    const workedMinutes = Math.floor(workedMs / 60000);
    const workedHours = workedMinutes / 60;

    let earlyDepartureMinutes = 0;
    if (checkOutTime < shiftEndTime) {
      earlyDepartureMinutes = Math.floor((shiftEndTime - checkOutTime) / 60000);
    }

    let overtimeMinutes = 0;
    if (checkOutTime > shiftEndTime) {
      overtimeMinutes = Math.floor((checkOutTime - shiftEndTime) / 60000);
    }

    let deductionDetails = null;
    let status = attendance.status;

    const halfDayThreshold = rules.halfDayWorkThresholdHours || 5;
    if (workedHours <= halfDayThreshold && status !== 'absent') {
      status = 'half-day';
      deductionDetails = {
        type: 'half-day',
        amountMultiplier: 0.5,
        reason: `خصم نصف يوم (عمل ${Math.floor(workedHours)} ساعة و ${workedMinutes % 60} دقيقة)`,
        tier: 'half-day-work'
      };
    } else if (earlyDepartureMinutes > 0 && status !== 'absent') {
      const graceMinutes = rules.earlyDepartureGraceMinutes || 15;
      if (earlyDepartureMinutes > graceMinutes) {
        const multiplier = rules.earlyDepartureDeductionMultiplier || 1.5;
        const effectiveMinutes = earlyDepartureMinutes * multiplier;
        deductionDetails = {
          type: 'early',
          minutes: effectiveMinutes,
          reason: `انصراف مبكر ${earlyDepartureMinutes} دقيقة × ${multiplier}`,
          tier: 'minutes-early'
        };
      }
    }

    if (deductionDetails) {
      const moneyAmount = this._calculateDeductionMoney(employee, deductionDetails, rules);
      await Deduction.create({
        employeeId: employee.id,
        date: attendance.date,
        amount: moneyAmount,
        reason: deductionDetails.reason,
        type: deductionDetails.type === 'early' ? 'other' : deductionDetails.type,
        isAutoCalculated: true,
        attendanceId: attendance.id
      });
    }

    await attendance.update({ 
      earlyDepartureMinutes, 
      overtimeMinutes,
      status 
    });
  }

  /**
   * تسجيل حضور وانصراف يدوي (أدمن)
   * FIX BUG-022: يحسب الانصراف المبكر وخصم نصف يوم
   */
  async createManualAttendance({ employeeId, date, checkInTime, checkOutTime }) {
    await loadModels();
    
    // التحقق من وجود سجل
    let attendance = await Attendance.findOne({ where: { employeeId, date } });
    if (attendance) {
      throw new Error('يوجد سجل حضور لهذا الموظف في هذا اليوم');
    }

    const employee = await Employee.findByPk(employeeId);
    const rules = await attendanceRuleService.getAll();
    const isPeak = await this.isPeakDay(date);

    // إنشاء السجل فارغ مبدئياً
    attendance = await Attendance.create({
      employeeId,
      date,
      checkInTime: checkInTime ? new Date(checkInTime) : null,
      checkOutTime: checkOutTime ? new Date(checkOutTime) : null,
      isPeakDay: isPeak,
      status: 'present', // سيتم تحديثه
      type: 'manual'
    });

    // إذا تم تحديد وقت حضور، نقوم بحساب الخصومات
    if (checkInTime) {
      await this.recalculateDeductions(attendance, employee, rules);
    }
    
    // FIX BUG-022: إذا تم تحديد انصراف، نحسب الإضافي والانصراف المبكر
    if (checkOutTime && checkInTime) {
      await this.recalculateCheckoutDeductions(attendance, employee, rules);
    }

    // إعادة جلب السجل المحدث
    await attendance.reload();
    return attendance;
  }

  /**
   * تسجيل غياب يدوي (للأدمن)
   */
  async markAbsent(employeeId, date, reason = 'غياب بدون إذن', manualDeductionAmount = null) {
    await loadModels();
    
    const employee = await Employee.findByPk(employeeId);
    if (!employee) throw new Error('الموظف غير موجود');
    
    const rules = await attendanceRuleService.getAll();
    const isPeak = await this.isPeakDay(date);
    
    // إنشاء سجل حضور بحالة غياب
    let attendance = await Attendance.findOne({
      where: { employeeId, date }
    });
    
    if (attendance) {
      if (attendance.graceMinutesUsed > 0) {
        const month = date.slice(0, 7);
        const graceBalance = await MonthlyGraceBalance.findOne({
          where: { employeeId, month }
        });

        if (graceBalance) {
          await graceBalance.update({
            usedMinutes: Math.max(0, graceBalance.usedMinutes - attendance.graceMinutesUsed),
            remainingMinutes: Math.min(graceBalance.totalMinutes, graceBalance.remainingMinutes + attendance.graceMinutesUsed)
          });
        }
      }

      await Deduction.destroy({
        where: {
          attendanceId: attendance.id,
          isAutoCalculated: true
        }
      });

      await attendance.update({
        status: 'absent',
        lateMinutes: 0,
        graceMinutesUsed: 0,
        earlyDepartureMinutes: 0,
        overtimeMinutes: 0,
        isPeakDay: isPeak
      });
    } else {
      attendance = await Attendance.create({
        employeeId,
        date,
        status: 'absent',
        isPeakDay: isPeak
      });
    }
    
    // حساب الخصم
    const workingHoursPerDay = rules.workingHoursPerDay || 10;
    let deductionDays = 1; // يوم واحد عادي
    
    // إذا كان يوم ذروة بدون إذن = 3 أيام خصم
    if (isPeak) {
      deductionDays = rules.absentPeakDayPenalty || 3;
    }
    
    const fullDayMinutes = workingHoursPerDay * 60;
    const effectiveMinutes = fullDayMinutes * deductionDays;
    
    let moneyAmount = 0;
    
    if (manualDeductionAmount !== null && manualDeductionAmount !== undefined) {
      // استخدام القيمة المدخلة يدوياً
      moneyAmount = Number(manualDeductionAmount);
    } else {
      // الحساب التلقائي باستخدام الهيلبر الموحد
      const details = {
        type: isPeak ? 'peak-absent' : 'absent',
        amountMultiplier: deductionDays,
        originalMinutes: effectiveMinutes,
        effectiveMinutes: effectiveMinutes
      };
      
      moneyAmount = this._calculateDeductionMoney(employee, details, rules);
    }
    
    const deduction = await Deduction.create({
      employeeId,
      attendanceId: attendance.id,
      date,
      amount: Math.ceil(moneyAmount),
      reason: isPeak ? `${reason} (يوم ذروة - خصم ${deductionDays} أيام)` : reason,
      type: isPeak ? 'peak-absent' : 'absent',
      isAutoCalculated: true,
      ruleApplied: JSON.stringify({
        isPeakDay: isPeak,
        deductionDays,
        effectiveMinutes
      })
    });
    
    return {
      attendance: attendance.toJSON(),
      deduction: deduction.toJSON()
    };
  }
}

export default new AttendanceService();
