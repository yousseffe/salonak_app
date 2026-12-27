import React from 'react';
import { 
  Info,
  TrendingDown,
  TrendingUp,
  Award,
  Clock,
  Calendar,
  AlertTriangle,
  XCircle,
  Flame,
  Timer,
  Gift
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { 
  Tooltip, 
  TooltipContent, 
  TooltipTrigger 
} from '@/components/ui/tooltip';
import type { DeductionData, IncentiveData } from '@/lib/ipc-api';

interface DeductionCardProps {
  deduction: DeductionData;
  onEdit?: () => void;
  onDelete?: () => void;
}

/**
 * كارت عرض خصم واحد مع شرح مفصل
 */
export function DeductionCard({ deduction, onEdit, onDelete }: DeductionCardProps) {
  // Parse ruleApplied if it's a string
  const ruleApplied = deduction.ruleApplied ? 
    (typeof deduction.ruleApplied === 'string' ? JSON.parse(deduction.ruleApplied) : deduction.ruleApplied) 
    : null;

  const getDeductionTypeInfo = () => {
    switch (deduction.type) {
      case 'late':
        return {
          label: 'تأخير',
          icon: <Clock className="w-4 h-4" />,
          color: 'bg-orange-500',
          explanation: 'خصم بسبب التأخير عن موعد الحضور الرسمي'
        };
      case 'absent':
        return {
          label: 'غياب',
          icon: <XCircle className="w-4 h-4" />,
          color: 'bg-red-500',
          explanation: 'غياب عن العمل بدون إذن مسبق'
        };
      case 'peak-absent':
        return {
          label: 'غياب يوم ذروة',
          icon: <Flame className="w-4 h-4" />,
          color: 'bg-red-600',
          explanation: 'غياب في يوم ذروة (خميس/جمعة/سبت/أحد) = خصم 3 أيام!'
        };
      case 'half-day':
        return {
          label: 'نصف يوم',
          icon: <AlertTriangle className="w-4 h-4" />,
          color: 'bg-yellow-500',
          explanation: 'تأخير من 61 إلى 90 دقيقة = خصم 5 ساعات'
        };
      default:
        return {
          label: 'خصم آخر',
          icon: <TrendingDown className="w-4 h-4" />,
          color: 'bg-gray-500',
          explanation: 'خصم يدوي أو لسبب آخر'
        };
    }
  };

  const typeInfo = getDeductionTypeInfo();

  const getDetailedExplanation = () => {
    if (!ruleApplied) return deduction.reason;

    let explanation = '';
    
    switch (ruleApplied.tier) {
      case 'simple':
        explanation = `
          📊 نظام الدقيقة بدقيقتين:
          • التأخير الأصلي: ${ruleApplied.originalMinutes} دقيقة
          • الخصم الفعلي: ${ruleApplied.originalMinutes} × 2 = ${ruleApplied.effectiveMinutes} دقيقة
          • السبب: رصيد السماح الشهري نفذ
        `;
        break;
      case 'penalty-hour':
        explanation = `
          ⚠️ تجاوز الحد اليومي:
          • التأخير: ${ruleApplied.originalMinutes} دقيقة (أكثر من 30)
          • العقوبة: خصم ساعة كاملة (60 دقيقة)
          • السبب: كسر حاجز الـ 30 دقيقة
        `;
        break;
      case 'progressive':
        explanation = `
          📈 نظام الشرائح التصاعدي:
          • التأخير: ${ruleApplied.originalMinutes} دقيقة
          • ساعة عقوبة (لتجاوز 30 دقيقة)
          • + كل دقيقة إضافية × 2
          • الإجمالي: ${ruleApplied.effectiveMinutes} دقيقة خصم
        `;
        break;
      case 'half-day':
        explanation = `
          ⏰ خصم نصف يوم:
          • التأخير: ${ruleApplied.originalMinutes} دقيقة (61-90)
          • الخصم: 5 ساعات (300 دقيقة)
          • السبب: تأخير كبير يعادل نصف يوم غياب
        `;
        break;
      case 'absent':
        explanation = `
          ❌ خصم يوم كامل:
          • التأخير: ${ruleApplied.originalMinutes} دقيقة (أكثر من 90)
          • الخصم: يوم كامل (10 ساعات)
          • السبب: يُعتبر غياب كامل
          • ⚠️ عمولات اليوم مخصومة!
        `;
        break;
      default:
        explanation = deduction.reason;
    }

    if (ruleApplied.isPeakDay) {
      explanation += '\n🔥 يوم ذروة = الخصم مضاعف!';
    }

    return explanation;
  };

  return (
    <div className="p-4 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-900 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Badge className={`${typeInfo.color} gap-1`}>
            {typeInfo.icon}
            {typeInfo.label}
          </Badge>
          <span className="text-sm text-muted-foreground">{deduction.date}</span>
          {deduction.isAutoCalculated && (
            <Tooltip>
              <TooltipTrigger>
                <Badge variant="outline" className="text-xs">تلقائي</Badge>
              </TooltipTrigger>
              <TooltipContent>تم حسابه تلقائياً بناءً على قواعد الحضور</TooltipContent>
            </Tooltip>
          )}
        </div>
        <span className="text-2xl font-bold text-red-600">-{deduction.amount} ج.م</span>
      </div>

      {/* Reason */}
      <p className="font-medium text-red-800 dark:text-red-300">{deduction.reason}</p>

      {/* Detailed Explanation */}
      <div className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30 p-3 rounded">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <pre className="whitespace-pre-wrap font-sans text-xs">{getDetailedExplanation()}</pre>
      </div>

      {/* Late Minutes Info */}
      {deduction.lateMinutes && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Timer className="w-4 h-4" />
          <span>دقائق التأخير الأصلية: {deduction.lateMinutes} دقيقة</span>
        </div>
      )}
    </div>
  );
}

interface IncentiveCardProps {
  incentive: IncentiveData;
  onEdit?: () => void;
  onDelete?: () => void;
}

/**
 * كارت عرض حافز واحد مع شرح مفصل
 */
export function IncentiveCard({ incentive, onEdit, onDelete }: IncentiveCardProps) {
  const getIncentiveTypeInfo = () => {
    switch (incentive.type) {
      case 'commitment':
        return {
          label: 'مكافأة الالتزام',
          icon: <Award className="w-4 h-4" />,
          color: 'bg-yellow-500',
          explanation: 'مكافأة شهرية للموظف الملتزم الذي لم يستخدم أكثر من 30 دقيقة من رصيد السماح'
        };
      case 'peak-days':
        return {
          label: 'حافز أيام الذروة',
          icon: <Flame className="w-4 h-4" />,
          color: 'bg-purple-500',
          explanation: 'حافز للحضور في كل أيام الذروة (الخميس والجمعة والسبت والأحد) بدون تأخير أو غياب'
        };
      case 'overtime':
        return {
          label: 'بدل إضافي',
          icon: <Clock className="w-4 h-4" />,
          color: 'bg-blue-500',
          explanation: 'مقابل ساعات العمل الإضافي × معامل 1.5'
        };
      case 'holiday-overtime':
        return {
          label: 'إضافي إجازة',
          icon: <Calendar className="w-4 h-4" />,
          color: 'bg-green-500',
          explanation: 'مقابل العمل في أيام الإجازات الرسمية × معامل 2'
        };
      default:
        return {
          label: 'حافز آخر',
          icon: <Gift className="w-4 h-4" />,
          color: 'bg-gray-500',
          explanation: 'حافز يدوي أو مكافأة خاصة'
        };
    }
  };

  const typeInfo = getIncentiveTypeInfo();

  return (
    <div className="p-4 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-900 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Badge className={`${typeInfo.color} gap-1`}>
            {typeInfo.icon}
            {typeInfo.label}
          </Badge>
          <span className="text-sm text-muted-foreground">{incentive.month}</span>
          {incentive.isAutoCalculated && (
            <Tooltip>
              <TooltipTrigger>
                <Badge variant="outline" className="text-xs">تلقائي</Badge>
              </TooltipTrigger>
              <TooltipContent>تم حسابه تلقائياً في نهاية الشهر</TooltipContent>
            </Tooltip>
          )}
        </div>
        <span className="text-2xl font-bold text-green-600">+{incentive.amount} ج.م</span>
      </div>

      {/* Description */}
      <p className="font-medium text-green-800 dark:text-green-300">
        {incentive.description || typeInfo.label}
      </p>

      {/* Explanation */}
      <div className="flex items-start gap-2 text-sm text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30 p-3 rounded">
        <Award className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <span>{typeInfo.explanation}</span>
      </div>
    </div>
  );
}

/**
 * كارت توضيحي لنظام الخصومات
 */
export function DeductionSystemExplanation() {
  return (
    <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-white dark:from-orange-950/30 dark:to-background">
      <CardHeader>
        <CardTitle className="text-orange-700 dark:text-orange-400 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          نظام الخصومات التصاعدي
        </CardTitle>
        <CardDescription>
          يُطبق تلقائياً عند تجاوز رصيد السماح أو الحد اليومي
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center gap-3">
            <Badge variant="secondary">1-30 دقيقة</Badge>
            <span className="text-sm">→ يُخصم من رصيد السماح الشهري (120 دقيقة)</span>
          </div>
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center gap-3">
            <Badge className="bg-yellow-500">31 دقيقة</Badge>
            <span className="text-sm">→ خصم ساعة كاملة (عقوبة كسر الحد اليومي)</span>
          </div>
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center gap-3">
            <Badge className="bg-orange-500">32-60 دقيقة</Badge>
            <span className="text-sm">→ ساعة عقوبة + كل دقيقة إضافية × 2</span>
          </div>
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center gap-3">
            <Badge className="bg-red-500">61-90 دقيقة</Badge>
            <span className="text-sm">→ خصم نصف يوم (5 ساعات)</span>
          </div>
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center gap-3">
            <Badge variant="destructive">+90 دقيقة</Badge>
            <span className="text-sm">→ غياب = خصم يوم كامل + عمولات اليوم</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * كارت توضيحي لنظام الحوافز
 */
export function IncentiveSystemExplanation() {
  return (
    <Card className="border-green-200 bg-gradient-to-br from-green-50 to-white dark:from-green-950/30 dark:to-background">
      <CardHeader>
        <CardTitle className="text-green-700 dark:text-green-400 flex items-center gap-2">
          <Gift className="w-5 h-5" />
          نظام الحوافز والمكافآت
        </CardTitle>
        <CardDescription>
          يُحسب تلقائياً في نهاية كل شهر
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-yellow-500" />
              <span className="font-medium">مكافأة الالتزام</span>
            </div>
            <Badge className="bg-yellow-500">500 ج.م</Badge>
          </div>
          <p className="text-xs text-muted-foreground pr-6">
            للموظف الذي لم يستخدم أكثر من 30 دقيقة من رصيد السماح طوال الشهر
          </p>
          
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-purple-500" />
              <span className="font-medium">حافز أيام الذروة</span>
            </div>
            <Badge className="bg-purple-500">200 ج.م</Badge>
          </div>
          <p className="text-xs text-muted-foreground pr-6">
            للحضور الكامل في أيام الخميس والجمعة والسبت والأحد بدون تأخير أو غياب
          </p>
          
          <div className="p-3 bg-white dark:bg-background rounded-lg border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-500" />
              <span className="font-medium">بدل الإضافي</span>
            </div>
            <Badge className="bg-blue-500">× 1.5</Badge>
          </div>
          <p className="text-xs text-muted-foreground pr-6">
            كل ساعة عمل إضافي تُحسب بساعة ونصف (في الإجازات × 2)
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
