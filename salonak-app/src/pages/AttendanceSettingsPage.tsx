import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Calendar,
  Award,
  AlertTriangle,
  Save,
  RotateCcw,
  Info,
  CheckCircle,
  XCircle,
  HelpCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { attendanceRuleApi } from '@/lib/ipc-api';

/**
 * صفحة إعدادات نظام الحضور والانصراف
 * تتيح للأدمن تعديل قواعد الحضور بسهولة مع شرح واضح لكل بند
 */
export default function AttendanceSettingsPage() {
  const queryClient = useQueryClient();
  const [editedRules, setEditedRules] = useState<Record<string, any>>({});

  // جلب القواعد الحالية
  const { data: rules, isLoading } = useQuery({
    queryKey: ['attendanceRules'],
    queryFn: () => attendanceRuleApi.getAll()
  });

  // تحديث قاعدة
  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: any }) =>
      attendanceRuleApi.update(key, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendanceRules'] });
      toast.success('تم حفظ التعديلات بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء الحفظ');
    }
  });

  // إعادة تعيين للقيم الافتراضية
  const resetMutation = useMutation({
    mutationFn: (key: string) => attendanceRuleApi.resetToDefault(key),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendanceRules'] });
      toast.success('تمت إعادة التعيين للقيمة الافتراضية');
    }
  });

  useEffect(() => {
    if (rules) {
      setEditedRules(rules);
    }
  }, [rules]);

  const handleChange = (key: string, value: any) => {
    setEditedRules(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = (key: string) => {
    updateMutation.mutate({ key, value: editedRules[key] });
  };

  const handleReset = (key: string) => {
    resetMutation.mutate(key);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // تعريفات القواعد مع الشروحات
  const ruleDefinitions = [
    {
      key: 'monthlyGraceMinutes',
      label: 'رصيد السماح الشهري',
      description: 'إجمالي الدقائق المسموح بها للتأخير شهرياً بدون خصم',
      unit: 'دقيقة',
      icon: Clock,
      color: 'text-blue-500',
      example: 'مثال: 120 دقيقة = ساعتين شهرياً'
    },
    {
      key: 'dailyMaxLateMinutes',
      label: 'الحد اليومي للتأخير',
      description: 'أقصى تأخير مسموح في اليوم الواحد قبل تطبيق نظام الشرائح التصاعدي',
      unit: 'دقيقة',
      icon: AlertTriangle,
      color: 'text-orange-500',
      example: 'لو تجاوز هذا الحد، يتم خصم ساعة كعقوبة'
    },
    {
      key: 'officialCheckInTime',
      label: 'موعد الحضور الرسمي',
      description: 'الوقت المحدد لبدء العمل يومياً',
      unit: '',
      icon: Clock,
      color: 'text-green-500',
      example: 'يجب على الموظف الحضور قبل هذا الموعد',
      inputType: 'time'
    },
    {
      key: 'overtimeStartTime',
      label: 'بداية حساب الإضافي',
      description: 'الوقت الذي يبدأ بعده احتساب العمل الإضافي',
      unit: '',
      icon: Clock,
      color: 'text-purple-500',
      example: 'العمل بعد هذا الوقت يُحسب كإضافي',
      inputType: 'time'
    },
    {
      key: 'workingHoursPerDay',
      label: 'ساعات العمل اليومية',
      description: 'عدد ساعات العمل الرسمية في اليوم الواحد',
      unit: 'ساعة',
      icon: Clock,
      color: 'text-indigo-500',
      example: 'يُستخدم في حساب قيمة الخصم'
    },
    {
      key: 'lateDeductionMultiplier',
      label: 'مضاعف الخصم',
      description: 'نسبة الخصم لكل دقيقة تأخير (الدقيقة بكام؟)',
      unit: 'ضعف',
      icon: AlertTriangle,
      color: 'text-red-500',
      example: 'مثال: 2 = الدقيقة بدقيقتين'
    },
    {
      key: 'commitmentBonus',
      label: 'مكافأة الالتزام',
      description: 'المكافأة الشهرية للموظف الملتزم (لم يتجاوز 30 دقيقة من رصيد السماح)',
      unit: 'ج.م',
      icon: Award,
      color: 'text-yellow-500',
      example: 'يُصرف آخر الشهر للملتزمين فقط'
    },
    {
      key: 'peakDaysBonus',
      label: 'حافز أيام الذروة',
      description: 'المكافأة للحضور في كل أيام الذروة (الخميس، الجمعة، السبت، الأحد) بدون تأخير',
      unit: 'ج.م',
      icon: Calendar,
      color: 'text-emerald-500',
      example: 'يجب الحضور في الـ 4 أيام كاملين'
    },
    {
      key: 'absentPeakDayPenalty',
      label: 'عقوبة غياب يوم الذروة',
      description: 'عدد الأيام المخصومة عند الغياب بدون إذن في يوم ذروة',
      unit: 'يوم',
      icon: XCircle,
      color: 'text-red-600',
      example: 'غياب يوم ذروة = خصم 3 أيام من الراتب'
    },
    {
      key: 'overtimeMultiplier',
      label: 'مضاعف الإضافي العادي',
      description: 'نسبة احتساب ساعات العمل الإضافي في الأيام العادية',
      unit: 'ضعف',
      icon: Clock,
      color: 'text-cyan-500',
      example: 'مثال: 1.5 = الساعة بساعة ونص'
    },
    {
      key: 'holidayOvertimeMultiplier',
      label: 'مضاعف الإضافي في الإجازات',
      description: 'نسبة احتساب العمل في أيام الإجازات الرسمية',
      unit: 'ضعف',
      icon: Calendar,
      color: 'text-pink-500',
      example: 'مثال: 2 = الساعة بساعتين'
    }
  ];

  return (
    <TooltipProvider>
      <div className="container mx-auto py-6 px-4" dir="rtl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">⚙️ إعدادات نظام الحضور</h1>
          <p className="text-muted-foreground">
            تحكم في قواعد الحضور والخصومات والمكافآت لجميع الموظفين
          </p>
        </div>

        <Tabs defaultValue="timing" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-[600px]">
            <TabsTrigger value="timing">
              <Clock className="ml-2 h-4 w-4" />
              المواعيد
            </TabsTrigger>
            <TabsTrigger value="deductions">
              <AlertTriangle className="ml-2 h-4 w-4" />
              الخصومات
            </TabsTrigger>
            <TabsTrigger value="bonuses">
              <Award className="ml-2 h-4 w-4" />
              المكافآت
            </TabsTrigger>
            <TabsTrigger value="info">
              <Info className="ml-2 h-4 w-4" />
              شرح النظام
            </TabsTrigger>
          </TabsList>

          {/* تبويب المواعيد */}
          <TabsContent value="timing">
            <div className="grid gap-6 md:grid-cols-2">
              {ruleDefinitions
                .filter(r => ['officialCheckInTime', 'overtimeStartTime', 'workingHoursPerDay', 'monthlyGraceMinutes', 'dailyMaxLateMinutes'].includes(r.key))
                .map(rule => (
                  <RuleCard
                    key={rule.key}
                    rule={rule}
                    value={editedRules[rule.key]}
                    onChange={(value) => handleChange(rule.key, value)}
                    onSave={() => handleSave(rule.key)}
                    onReset={() => handleReset(rule.key)}
                    isSaving={updateMutation.isPending}
                  />
                ))}
            </div>
          </TabsContent>

          {/* تبويب الخصومات */}
          <TabsContent value="deductions">
            <div className="space-y-6">
              {/* شرح نظام الشرائح */}
              <Card className="border-orange-200 bg-orange-50">
                <CardHeader>
                  <CardTitle className="text-orange-700 flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5" />
                    نظام الشرائح التصاعدي للخصم
                  </CardTitle>
                  <CardDescription className="text-orange-600">
                    يُطبق تلقائياً عند تجاوز الحد اليومي للتأخير
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-3 bg-white rounded-lg">
                      <Badge variant="destructive">31 دقيقة</Badge>
                      <span>= خصم ساعة كاملة (عقوبة كسر الحد)</span>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white rounded-lg">
                      <Badge variant="destructive">32-60 دقيقة</Badge>
                      <span>= ساعة عقوبة + كل دقيقة إضافية × 2</span>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white rounded-lg">
                      <Badge variant="destructive">61-90 دقيقة</Badge>
                      <span>= خصم نصف يوم (5 ساعات)</span>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-white rounded-lg">
                      <Badge variant="destructive">+90 دقيقة</Badge>
                      <span>= غياب = خصم يوم كامل</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-6 md:grid-cols-2">
                {ruleDefinitions
                  .filter(r => ['lateDeductionMultiplier', 'absentPeakDayPenalty'].includes(r.key))
                  .map(rule => (
                    <RuleCard
                      key={rule.key}
                      rule={rule}
                      value={editedRules[rule.key]}
                      onChange={(value) => handleChange(rule.key, value)}
                      onSave={() => handleSave(rule.key)}
                      onReset={() => handleReset(rule.key)}
                      isSaving={updateMutation.isPending}
                    />
                  ))}
              </div>
            </div>
          </TabsContent>

          {/* تبويب المكافآت */}
          <TabsContent value="bonuses">
            <div className="grid gap-6 md:grid-cols-2">
              {ruleDefinitions
                .filter(r => ['commitmentBonus', 'peakDaysBonus', 'overtimeMultiplier', 'holidayOvertimeMultiplier'].includes(r.key))
                .map(rule => (
                  <RuleCard
                    key={rule.key}
                    rule={rule}
                    value={editedRules[rule.key]}
                    onChange={(value) => handleChange(rule.key, value)}
                    onSave={() => handleSave(rule.key)}
                    onReset={() => handleReset(rule.key)}
                    isSaving={updateMutation.isPending}
                  />
                ))}
            </div>
          </TabsContent>

          {/* تبويب شرح النظام */}
          <TabsContent value="info">
            <Card>
              <CardHeader>
                <CardTitle>📖 كيف يعمل نظام الحضور؟</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-green-500" />
                    1. رصيد السماح الشهري ({editedRules.monthlyGraceMinutes || 120} دقيقة)
                  </h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>كل موظف عنده {editedRules.monthlyGraceMinutes || 120} دقيقة في الشهر يقدر يتأخرهم</li>
                    <li>الحد الأقصى للتأخير في اليوم الواحد: {editedRules.dailyMaxLateMinutes || 30} دقيقة</li>
                    <li>لو استنفذ الرصيد، كل دقيقة تأخير = {editedRules.lateDeductionMultiplier || 2} دقيقة خصم</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                    2. تجاوز الحد اليومي (أكثر من {editedRules.dailyMaxLateMinutes || 30} دقيقة)
                  </h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>الدقيقة 31: خصم ساعة كاملة كعقوبة</li>
                    <li>من 32 إلى 60: ساعة عقوبة + كل دقيقة إضافية بدقيقتين</li>
                    <li>من 61 إلى 90: خصم نصف يوم</li>
                    <li>أكثر من 90: يُعتبر غياب ويُخصم يوم كامل</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-blue-500" />
                    3. أيام الذروة (الخميس، الجمعة، السبت، الأحد)
                  </h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>حافز الـ Weekend: {editedRules.peakDaysBonus || 200} جنيه للحضور في الـ 4 أيام</li>
                    <li>الغياب بدون إذن: خصم {editedRules.absentPeakDayPenalty || 3} أيام من الراتب</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <Award className="h-5 w-5 text-yellow-500" />
                    4. المكافآت
                  </h3>
                  <ul className="list-disc list-inside space-y-2 text-muted-foreground">
                    <li>مكافأة الالتزام: {editedRules.commitmentBonus || 500} جنيه (لو ما تجاوزش 30 دقيقة من الرصيد)</li>
                    <li>الإضافي العادي: الساعة = {editedRules.overtimeMultiplier || 1.5} ساعة</li>
                    <li>الإضافي في الإجازات: الساعة = {editedRules.holidayOvertimeMultiplier || 2} ساعة</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </TooltipProvider>
  );
}

/**
 * كارت القاعدة الواحدة
 */
interface RuleCardProps {
  rule: {
    key: string;
    label: string;
    description: string;
    unit: string;
    icon: any;
    color: string;
    example: string;
    inputType?: string;
  };
  value: any;
  onChange: (value: any) => void;
  onSave: () => void;
  onReset: () => void;
  isSaving: boolean;
}

function RuleCard({ rule, value, onChange, onSave, onReset, isSaving }: RuleCardProps) {
  const Icon = rule.icon;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Icon className={`h-5 w-5 ${rule.color}`} />
          {rule.label}
          <Tooltip>
            <TooltipTrigger asChild>
              <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
              <p>{rule.example}</p>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
        <CardDescription>{rule.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Input
            type={rule.inputType || 'number'}
            value={value || ''}
            onChange={(e) => onChange(rule.inputType === 'time' ? e.target.value : Number(e.target.value))}
            className="flex-1"
          />
          {rule.unit && (
            <Badge variant="secondary">{rule.unit}</Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            onClick={onSave}
            disabled={isSaving}
            className="flex-1"
          >
            <Save className="ml-2 h-4 w-4" />
            حفظ
          </Button>
          <Button
            variant="outline"
            onClick={onReset}
            className="flex-1"
          >
            <RotateCcw className="ml-2 h-4 w-4" />
            افتراضي
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
