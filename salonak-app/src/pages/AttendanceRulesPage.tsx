import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Settings, Clock, Save, RefreshCw, RotateCcw, Flame, HelpCircle, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import { attendanceRuleApi } from '@/lib/ipc-api';
import type { AttendanceRules } from '@/lib/ipc-api';

// تعريف القواعد مع الوصف التفصيلي
const RULE_DEFINITIONS = {
  monthlyGraceMinutes: {
    label: 'رصيد السماح الشهري',
    suffix: 'دقيقة',
    tooltip: 'هذا هو عدد الدقائق المسموح بها للتأخير كل شهر لكل موظف. مثال: إذا كانت 120 دقيقة، فالموظف يمكنه التأخر بإجمالي 120 دقيقة طول الشهر بدون خصم.',
    example: 'لو موظف تأخر 10 دقائق يوم السبت و 15 دقيقة يوم الاثنين = 25 دقيقة من الـ 120',
  },
  dailyMaxLateMinutes: {
    label: 'أقصى تأخير يومي مسموح',
    suffix: 'دقيقة',
    tooltip: 'الحد الأقصى للتأخير في اليوم الواحد قبل تطبيق خصم إضافي. إذا تجاوز الموظف هذا الحد، يتم خصم أكثر.',
    example: 'لو الحد 30 دقيقة وتأخر 45 دقيقة = خصم ساعة كاملة + ضعف الـ 15 دقيقة الزيادة',
  },
  officialCheckInTime: {
    label: 'وقت الحضور الرسمي',
    suffix: '',
    tooltip: 'الموعد الرسمي لبدء العمل. أي حضور بعد هذا الوقت يُحسب تأخير.',
    example: 'لو الوقت 11:00 صباحاً وحضر 11:15 = تأخير 15 دقيقة',
  },
  overtimeStartTime: {
    label: 'بداية الإضافي',
    suffix: '',
    tooltip: 'الوقت الذي يبدأ بعده احتساب ساعات العمل الإضافي.',
    example: 'لو الوقت 9:00 مساءً وانصرف 10:00 مساءً = ساعة إضافي',
  },
  commitmentBonus: {
    label: 'مكافأة الالتزام الشهرية',
    suffix: 'ج.م',
    tooltip: 'مكافأة تُصرف للموظف الذي يلتزم بالحضور طوال الشهر بدون تأخيرات كثيرة (أقل من 30 دقيقة إجمالي).',
    example: 'موظف حضر الشهر كله بتأخير إجمالي 20 دقيقة = يحصل على المكافأة',
  },
  peakDaysBonus: {
    label: 'حافز أيام الذروة',
    suffix: 'ج.م',
    tooltip: 'حافز إضافي يُصرف للموظف الذي يحضر جميع أيام الذروة بدون تأخير أو غياب.',
    example: 'أيام الذروة: خميس + جمعة + سبت + أحد، الموظف الملتزم = يحصل على الحافز',
  },
  overtimeMultiplier: {
    label: 'معامل حساب الإضافي',
    suffix: '× (ضعف)',
    tooltip: 'نسبة احتساب ساعات العمل الإضافي. مثلاً 1.5 يعني كل ساعة إضافي = ساعة ونصف أجر.',
    example: '1.5 = ساعة إضافي تحسب ساعة ونصف | 2 = ساعة إضافي تحسب ساعتين',
  },
  holidayOvertimeMultiplier: {
    label: 'معامل إضافي الإجازات',
    suffix: '× (ضعف)',
    tooltip: 'نسبة احتساب العمل في الإجازات الرسمية. عادة تكون أعلى من الإضافي العادي.',
    example: '2 = العمل في إجازة رسمية، الساعة تحسب ساعتين أجر',
  },
  lateDeductionMultiplier: {
    label: 'معامل خصم التأخير',
    suffix: '× (ضعف)',
    tooltip: 'كل دقيقة تأخير بعد نفاد رصيد السماح تُخصم بهذا المعامل من الراتب.',
    example: '2 = كل دقيقة تأخير = خصم دقيقتين من الأجر',
  },
  absentPeakDayPenalty: {
    label: 'خصم غياب يوم الذروة',
    suffix: 'يوم',
    tooltip: 'عدد أيام الخصم من الراتب عند الغياب بدون إذن في يوم ذروة.',
    example: '3 = الغياب في يوم ذروة = خصم 3 أيام من الراتب',
  },


  minCheckoutGapMinutes: {
    label: 'أقل مدة قبل بصمة الانصراف',
    suffix: 'دقيقة',
    tooltip: 'أي بصمة بعد الحضور بأقل من هذه المدة يتم تجاهلها ولا تعتبر انصراف.',
    example: '120 = موظف بصم 11:00 وبصم تاني 11:05 = البصمة التانية تتجاهل',
  },
  maxShiftHours: {
    label: 'أقصى مدة للشيفت',
    suffix: 'ساعة',
    tooltip: 'البصمة خلال هذه المدة من الحضور تعتبر انصراف حتى لو بعد نص الليل.',
    example: '16 = حضر 11:00 الصبح وبصم 12:30 بالليل = انصراف',
  },
  workingHoursPerDay: {
    label: 'ساعات العمل اليومية',
    suffix: 'ساعة',
    tooltip: 'عدد ساعات العمل الرسمية في اليوم الواحد. يُستخدم في حساب الخصومات.',
    example: '10 ساعات = يوم العمل الكامل',
  },
  earlyDepartureGraceMinutes: {
    label: 'سماح الانصراف المبكر',
    suffix: 'دقيقة',
    tooltip: 'عدد الدقائق المسموح بها للانصراف المبكر قبل تطبيق الخصم.',
    example: '15 دقيقة = يمكن الانصراف قبل الموعد بـ 15 دقيقة بدون خصم',
  },
  earlyDepartureDeductionMultiplier: {
    label: 'معامل خصم الانصراف المبكر',
    suffix: '× (ضعف)',
    tooltip: 'نسبة الخصم لكل دقيقة انصراف مبكر خارج فترة السماح.',
    example: '1.5 = كل دقيقة انصراف مبكر تحسب بدقيقة ونصف خصم',
  },
  earlyDepartureFullDayPenaltyThresholdMinutes: {
    label: 'حد خصم اليوم الكامل (دقائق)',
    suffix: 'دقيقة',
    tooltip: 'إذا انصرف الموظف مبكراً بأكثر من هذه المدة، يتم خصم يوم كامل.',
    example: '180 دقيقة (3 ساعات) = انصراف مبكر 3 ساعات يخصم يوم كامل',
  },
  earlyDepartureSeverePenaltyThresholdMinutes: {
    label: 'حد الخصم المشدد (دقائق)',
    suffix: 'دقيقة',
    tooltip: 'إذا انصرف الموظف مبكراً جداً (تجاوز هذا الحد)، تطبق عقوبة مشددة.',
    example: '300 دقيقة (5 ساعات) = انصراف مبكر 5 ساعات يخصم يومين',
  },
  earlyDepartureSeverePenaltyDays: {
    label: 'أيام الخصم للعقوبة المشددة',
    suffix: 'يوم',
    tooltip: 'عدد الأيام التي يتم خصمها عند تجاوز حد الانصراف المبكر المشدد.',
    example: '2 = خصم يومين',
  },
  halfDayWorkThresholdHours: {
    label: 'حد احتساب نصف يوم (ساعات)',
    suffix: 'ساعة',
    tooltip: 'إذا عمل الموظف أقل من هذه الساعات، يعتبر نصف يوم عمل.',
    example: '5 ساعات = إذا عمل الموظف 5 ساعات فقط يحسب نصف يوم',
  },
};

const PEAK_DAYS = [
  { value: 0, label: 'الأحد' },
  { value: 1, label: 'الاثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
  { value: 6, label: 'السبت' },
];

export default function AttendanceRulesPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [rules, setRules] = useState<AttendanceRules | null>(null);
  const [editedRules, setEditedRules] = useState<Partial<AttendanceRules>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadRules = async () => {
    try {
      setLoading(true);
      const rulesData = await attendanceRuleApi.getAll();
      setRules(rulesData);
      setEditedRules({});
    } catch (error: any) {
      toast({ title: 'خطأ', description: 'فشل في تحميل الإعدادات', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadRules(); }, []);

  const handleValueChange = (key: keyof AttendanceRules, value: any) => {
    setEditedRules(prev => ({ ...prev, [key]: value }));
  };

  const getCurrentValue = (key: keyof AttendanceRules) => {
    return key in editedRules ? editedRules[key] : rules?.[key];
  };

  const hasChanges = Object.keys(editedRules).length > 0;

  const saveChanges = async () => {
    try {
      setSaving(true);
      for (const [key, value] of Object.entries(editedRules)) {
        await attendanceRuleApi.update(key, value);
      }
      toast({ title: 'تم الحفظ ✓', description: 'تم حفظ الإعدادات بنجاح' });
      await loadRules();
    } catch (error: any) {
      toast({ title: 'خطأ', description: 'فشل في حفظ الإعدادات', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const togglePeakDay = (day: number) => {
    const current = (getCurrentValue('peakDays') as number[]) || [];
    const newDays = current.includes(day) ? current.filter(d => d !== day) : [...current, day].sort();
    handleValueChange('peakDays', newDays);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><RefreshCw className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="container mx-auto p-6 space-y-6" dir="rtl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate('/attendance')}><ArrowRight className="w-4 h-4" /></Button>
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-2"><Settings className="w-8 h-8" />إعدادات الحضور والانصراف</h1>
              <p className="text-muted-foreground">هذه الإعدادات تطبق على جميع الموظفين • مرر الماوس على <HelpCircle className="w-4 h-4 inline text-blue-500" /> لمعرفة التفاصيل</p>
            </div>
          </div>
          {hasChanges && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditedRules({})}><RotateCcw className="w-4 h-4 ml-2" />إلغاء</Button>
              <Button onClick={saveChanges} disabled={saving} className="bg-green-600 hover:bg-green-700">
                {saving ? <RefreshCw className="w-4 h-4 ml-2 animate-spin" /> : <Save className="w-4 h-4 ml-2" />}حفظ التغييرات
              </Button>
            </div>
          )}
        </div>

        {/* Info Banner */}
        <Card className="bg-blue-50 dark:bg-blue-950/30 border-blue-200">
          <CardContent className="py-4">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-800 dark:text-blue-200">
                <p className="font-medium mb-1">ملاحظة هامة:</p>
                <ul className="list-disc list-inside space-y-1 text-blue-700 dark:text-blue-300">
                  <li>هذه القواعد العامة تطبق على <strong>جميع الموظفين</strong></li>
                  <li>كل موظف له <strong>سجل حضور منفصل</strong> ورصيد سماح خاص به</li>
                  <li>أي تعديل يبدأ من تاريخ الحفظ ولا يؤثر على الحسابات السابقة</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Peak Days */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle className="flex items-center gap-2"><Flame className="w-5 h-5 text-orange-500" />أيام الذروة</CardTitle>
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircle className="w-4 h-4 text-blue-500 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-sm p-3">
                  <p className="font-medium mb-1">ما هي أيام الذروة؟</p>
                  <p className="text-sm text-muted-foreground">هي أيام العمل المهمة التي يجب الالتزام فيها. الغياب بدون إذن في يوم ذروة = خصم أكبر.</p>
                  <p className="text-xs text-orange-500 mt-2">⚠️ الموظف الملتزم في كل أيام الذروة يحصل على حافز إضافي</p>
                </TooltipContent>
              </Tooltip>
            </div>
            <CardDescription>اختر الأيام التي تعتبرها أيام ذروة (عادة نهاية الأسبوع)</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {PEAK_DAYS.map((day) => {
              const isSelected = ((getCurrentValue('peakDays') as number[]) || []).includes(day.value);
              return (
                <Button
                  key={day.value}
                  variant={isSelected ? "default" : "outline"}
                  size="lg"
                  onClick={() => togglePeakDay(day.value)}
                  className={isSelected ? 'bg-orange-500 hover:bg-orange-600 gap-2' : 'gap-2'}
                >
                  {isSelected && <Flame className="w-4 h-4" />}
                  {day.label}
                </Button>
              );
            })}
          </CardContent>
        </Card>

        {/* Time Settings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <RuleInputWithTooltip
            ruleKey="officialCheckInTime"
            value={getCurrentValue('officialCheckInTime') as string}
            onChange={(v) => handleValueChange('officialCheckInTime', v)}
            type="time"
          />
          <RuleInputWithTooltip
            ruleKey="overtimeStartTime"
            value={getCurrentValue('overtimeStartTime') as string}
            onChange={(v) => handleValueChange('overtimeStartTime', v)}
            type="time"
          />
        </div>

        {/* Grace & Deduction Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="w-5 h-5" />إعدادات التأخير والسماح</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <RuleInputWithTooltip
              ruleKey="monthlyGraceMinutes"
              value={getCurrentValue('monthlyGraceMinutes') as number}
              onChange={(v) => handleValueChange('monthlyGraceMinutes', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="dailyMaxLateMinutes"
              value={getCurrentValue('dailyMaxLateMinutes') as number}
              onChange={(v) => handleValueChange('dailyMaxLateMinutes', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="lateDeductionMultiplier"
              value={getCurrentValue('lateDeductionMultiplier') as number}
              onChange={(v) => handleValueChange('lateDeductionMultiplier', parseFloat(v))}
              type="number"
              step={0.5}
            />
            <RuleInputWithTooltip
              ruleKey="absentPeakDayPenalty"
              value={getCurrentValue('absentPeakDayPenalty') as number}
              onChange={(v) => handleValueChange('absentPeakDayPenalty', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="workingHoursPerDay"
              value={getCurrentValue('workingHoursPerDay') as number}
              onChange={(v) => handleValueChange('workingHoursPerDay', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="minCheckoutGapMinutes"
              value={getCurrentValue('minCheckoutGapMinutes') as number}
              onChange={(v) => handleValueChange('minCheckoutGapMinutes', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="maxShiftHours"
              value={getCurrentValue('maxShiftHours') as number}
              onChange={(v) => handleValueChange('maxShiftHours', parseFloat(v))}
              type="number"
            />
          </CardContent>
        </Card>

        {/* Early Departure Settings */}
        <Card className="border-red-200 bg-red-50/10 dark:bg-red-950/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-700 dark:text-red-400"><RotateCcw className="w-5 h-5 transform scale-x-[-1]" />إعدادات الانصراف المبكر</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <RuleInputWithTooltip
              ruleKey="earlyDepartureGraceMinutes"
              value={getCurrentValue('earlyDepartureGraceMinutes') as number}
              onChange={(v) => handleValueChange('earlyDepartureGraceMinutes', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="earlyDepartureDeductionMultiplier"
              value={getCurrentValue('earlyDepartureDeductionMultiplier') as number}
              onChange={(v) => handleValueChange('earlyDepartureDeductionMultiplier', parseFloat(v))}
              type="number"
              step={0.5}
            />
            <RuleInputWithTooltip
              ruleKey="earlyDepartureFullDayPenaltyThresholdMinutes"
              value={getCurrentValue('earlyDepartureFullDayPenaltyThresholdMinutes') as number}
              onChange={(v) => handleValueChange('earlyDepartureFullDayPenaltyThresholdMinutes', parseFloat(v))}
              type="number"
            />
            <div className="col-span-full border-t pt-4 mt-2">
              <h4 className="text-sm font-semibold mb-3 text-red-800 dark:text-red-300">عقوبات الانصراف المبكر جداً (نصف يوم / يوم / أكثر)</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <RuleInputWithTooltip
                  ruleKey="halfDayWorkThresholdHours"
                  value={getCurrentValue('halfDayWorkThresholdHours') as number}
                  onChange={(v) => handleValueChange('halfDayWorkThresholdHours', parseFloat(v))}
                  type="number"
                  step={0.5}
                />
                <RuleInputWithTooltip
                  ruleKey="earlyDepartureSeverePenaltyThresholdMinutes"
                  value={getCurrentValue('earlyDepartureSeverePenaltyThresholdMinutes') as number}
                  onChange={(v) => handleValueChange('earlyDepartureSeverePenaltyThresholdMinutes', parseFloat(v))}
                  type="number"
                />
                <RuleInputWithTooltip
                  ruleKey="earlyDepartureSeverePenaltyDays"
                  value={getCurrentValue('earlyDepartureSeverePenaltyDays') as number}
                  onChange={(v) => handleValueChange('earlyDepartureSeverePenaltyDays', parseFloat(v))}
                  type="number"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Incentive Settings */}
        <Card className="border-green-200 bg-green-50/50 dark:bg-green-950/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-700 dark:text-green-400">💰 المكافآت والحوافز</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <RuleInputWithTooltip
              ruleKey="commitmentBonus"
              value={getCurrentValue('commitmentBonus') as number}
              onChange={(v) => handleValueChange('commitmentBonus', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="peakDaysBonus"
              value={getCurrentValue('peakDaysBonus') as number}
              onChange={(v) => handleValueChange('peakDaysBonus', parseFloat(v))}
              type="number"
            />
            <RuleInputWithTooltip
              ruleKey="overtimeMultiplier"
              value={getCurrentValue('overtimeMultiplier') as number}
              onChange={(v) => handleValueChange('overtimeMultiplier', parseFloat(v))}
              type="number"
              step={0.5}
            />
            <RuleInputWithTooltip
              ruleKey="holidayOvertimeMultiplier"
              value={getCurrentValue('holidayOvertimeMultiplier') as number}
              onChange={(v) => handleValueChange('holidayOvertimeMultiplier', parseFloat(v))}
              type="number"
              step={0.5}
            />
          </CardContent>
        </Card>
      </div>
    </TooltipProvider >
  );
}

// Component for rule input with tooltip
function RuleInputWithTooltip({
  ruleKey,
  value,
  onChange,
  type = 'number',
  step = 1
}: {
  ruleKey: keyof typeof RULE_DEFINITIONS;
  value: number | string;
  onChange: (v: string) => void;
  type?: 'number' | 'time';
  step?: number;
}) {
  const def = RULE_DEFINITIONS[ruleKey];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium">{def.label}</label>
        <Tooltip>
          <TooltipTrigger asChild>
            <HelpCircle className="w-4 h-4 text-blue-500 cursor-help hover:text-blue-600 transition-colors" />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs p-3 space-y-2">
            <p className="text-sm">{def.tooltip}</p>
            <p className="text-xs text-muted-foreground border-t pt-2">📌 مثال: {def.example}</p>
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="flex items-center gap-2">
        <Input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1"
          step={step}
          min={0}
        />
        {def.suffix && <span className="text-sm text-muted-foreground whitespace-nowrap">{def.suffix}</span>}
      </div>
    </div>
  );
}
