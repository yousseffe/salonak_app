// Lazy loading for models to ensure database is connected
let AttendanceRule;

const loadModels = async () => {
  if (!AttendanceRule) {
    const module = await import('../models/AttendanceRule.js');
    AttendanceRule = module.AttendanceRule;
  }
};

class AttendanceRuleService {
  async getAll() {
    await loadModels();
    
    const rules = await AttendanceRule.findAll();
    const result = {};
    
    // Convert array of rules to object Key:Value
    rules.forEach(rule => {
      result[rule.key] = rule.value;
    });

    // Merge with defaults if some keys missing
    const defaults = this.getDefaults();
    return { ...defaults, ...result };
  }

  async getAllDetailed() {
    await loadModels();
    
    return await AttendanceRule.findAll({
      order: [['createdAt', 'DESC']]
    });
  }

  async get(key) {
    await loadModels();
    
    const rule = await AttendanceRule.findOne({ where: { key } });
    if (rule) return rule.value;
    return this.getDefaults()[key];
  }

  async update(key, value, effectiveFrom = null, createdBy = 'System') {
    await loadModels();
    
    const existing = await AttendanceRule.findOne({ where: { key } });
    if (existing) {
       await existing.update({ value, effectiveFrom: effectiveFrom || new Date() });
       return existing;
    } else {
       return await AttendanceRule.create({
         key,
         value,
         effectiveFrom: effectiveFrom || new Date(),
         createdBy
       });
    }
  }

  async getHistory(key) {
    await loadModels();
    // For now, just return the current value
    const rule = await AttendanceRule.findOne({ where: { key } });
    return rule ? [rule.toJSON()] : [];
  }

  async resetToDefault(key, createdBy = 'System') {
    const defaults = this.getDefaults();
    if (defaults[key] !== undefined) {
      return await this.update(key, defaults[key], null, createdBy);
    }
    throw new Error(`Unknown rule key: ${key}`);
  }

  async seedDefaults() {
    await loadModels();
    
    const defaults = this.getDefaults();
    for (const [key, value] of Object.entries(defaults)) {
      const existing = await AttendanceRule.findOne({ where: { key } });
      if (!existing) {
        await AttendanceRule.create({
          key,
          value,
          defaultValue: value,
          description: `Default value for ${key}`,
          createdBy: 'System'
        });
      }
    }
    console.log('✅ Attendance rules seeded');
  }

  getDefaults() {
    return {
      monthlyGraceMinutes: 120,
      dailyMaxLateMinutes: 30,
      officialCheckInTime: '11:00:00',
      overtimeStartTime: '21:00:00',
      peakDays: [4, 5, 6, 0], // Thu, Fri, Sat, Sun
      commitmentBonus: 500,
      peakDaysBonus: 200,
      overtimeMultiplier: 1.5,
      holidayOvertimeMultiplier: 2.0,
      lateDeductionMultiplier: 2.0,
      absentPeakDayPenalty: 3, // Days
      workingHoursPerDay: 10,
      minCheckoutGapMinutes: 120, // بصمة قبل المدة دي من الحضور لا تعتبر انصراف
      maxShiftHours: 16, // أقصى مدة شيفت مفتوح تقبل بصمة انصراف
      
      // New Early Departure Rules
      earlyDepartureGraceMinutes: 15, // سماح انصراف مبكر
      earlyDepartureDeductionMultiplier: 1.5, // معامل خصم الدقيقة بدقيقة ونصف
      earlyDepartureFullDayPenaltyThresholdMinutes: 180, // انصراف مبكر 3 ساعات = خصم يوم كامل
      earlyDepartureSeverePenaltyThresholdMinutes: 300, // انصراف مبكر 5 ساعات = خصم يومين (أو أكثر)
      earlyDepartureSeverePenaltyDays: 2, // عدد أيام الخصم للعقوبة القصوى
      halfDayWorkThresholdHours: 5 // أقل من 5 ساعات عمل = نصف يوم
    };
  }
}

export default new AttendanceRuleService();
