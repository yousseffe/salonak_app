import React from 'react';
import { 
  Clock, 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  LogIn,
  LogOut,
  Timer,
  Flame,
  TrendingUp,
  TrendingDown,
  HelpCircle,
  Info
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { 
  Tooltip, 
  TooltipContent, 
  TooltipTrigger 
} from '@/components/ui/tooltip';
import type { AttendanceData } from '@/lib/ipc-api';

interface AttendanceTableRowProps {
  record: AttendanceData;
  employeeName?: string;
  showEmployee?: boolean;
}

/**
 * صف واحد في جدول الحضور مع توضيحات شاملة لكل رقم
 */
export function AttendanceTableRow({ record, employeeName, showEmployee = false }: AttendanceTableRowProps) {
  const recordDate = parseISO(record.date);
  const dayName = format(recordDate, 'EEEE', { locale: ar });

  // Format time nicely
  const formatTime = (time: string | Date | null) => {
    if (!time) return '---';
    return format(new Date(time), 'hh:mm a', { locale: ar });
  };

  // Get status info with explanation
  const getStatusInfo = () => {
    const status = record.status;
    
    if (status === 'absent') {
      return {
        text: 'غائب',
        color: 'destructive' as const,
        icon: <XCircle className="w-3 h-3" />,
        explanation: 'لم يحضر في هذا اليوم أو تأخر أكثر من 90 دقيقة'
      };
    }
    if (status === 'half-day') {
      return {
        text: 'نصف يوم',
        color: 'warning' as const,
        icon: <AlertTriangle className="w-3 h-3" />,
        explanation: 'تأخير من 61 إلى 90 دقيقة = خصم نصف يوم (5 ساعات)'
      };
    }
    if (status === 'late') {
      return {
        text: 'متأخر',
        color: 'warning' as const,
        icon: <Clock className="w-3 h-3" />,
        explanation: `تأخر ${record.lateMinutes} دقيقة عن موعد الحضور الرسمي`
      };
    }
    return {
      text: 'حاضر',
      color: 'success' as const,
      icon: <CheckCircle className="w-3 h-3" />,
      explanation: 'حضر في الموعد المحدد - ممتاز!'
    };
  };

  const statusInfo = getStatusInfo();

  return (
    <tr className={`hover:bg-muted/50 transition-colors ${record.isPeakDay ? 'bg-purple-50/50' : ''}`}>
      {/* التاريخ */}
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm">{format(recordDate, 'dd/MM/yyyy')}</span>
          {record.isPeakDay && (
            <Tooltip>
              <TooltipTrigger>
                <Flame className="w-4 h-4 text-purple-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>يوم ذروة (خميس/جمعة/سبت/أحد)</p>
                <p className="text-orange-300">الغياب فيه = خصم 3 أيام!</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
        <div className="text-xs text-muted-foreground">{dayName}</div>
      </td>

      {/* اسم الموظف (اختياري) */}
      {showEmployee && (
        <td className="px-4 py-3 font-medium">{employeeName}</td>
      )}

      {/* وقت الحضور */}
      <td className="px-4 py-3">
        <Tooltip>
          <TooltipTrigger>
            <div className={`flex items-center gap-1 ${record.lateMinutes > 0 ? 'text-orange-600' : 'text-green-600'}`}>
              <LogIn className="w-4 h-4" />
              <span className="font-medium">{formatTime(record.checkInTime)}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            {record.checkInTime ? (
              <>
                <p>سجّل حضوره في هذا الوقت</p>
                {record.lateMinutes > 0 && (
                  <p className="text-orange-300">متأخر {record.lateMinutes} دقيقة عن الموعد</p>
                )}
              </>
            ) : (
              <p>لم يسجّل حضور</p>
            )}
          </TooltipContent>
        </Tooltip>
      </td>

      {/* وقت الانصراف */}
      <td className="px-4 py-3">
        <Tooltip>
          <TooltipTrigger>
            <div className={`flex items-center gap-1 ${record.overtimeMinutes > 0 ? 'text-blue-600' : ''}`}>
              <LogOut className="w-4 h-4" />
              <span className="font-medium">{formatTime(record.checkOutTime)}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            {record.checkOutTime ? (
              <>
                <p>سجّل انصرافه في هذا الوقت</p>
                {record.overtimeMinutes > 0 && (
                  <p className="text-blue-300">عمل إضافي {record.overtimeMinutes} دقيقة! 🎉</p>
                )}
              </>
            ) : (
              <p>لم يسجّل انصراف بعد</p>
            )}
          </TooltipContent>
        </Tooltip>
      </td>

      {/* التأخير */}
      <td className="px-4 py-3">
        {record.lateMinutes > 0 ? (
          <Tooltip>
            <TooltipTrigger>
              <Badge variant="destructive" className="gap-1 cursor-help">
                <TrendingDown className="w-3 h-3" />
                {record.lateMinutes} د
              </Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              <p className="font-medium">تأخر {record.lateMinutes} دقيقة</p>
              {record.graceMinutesUsed > 0 && (
                <p className="text-blue-300">
                  ✓ استخدم {record.graceMinutesUsed} دقيقة من رصيد السماح
                </p>
              )}
              {record.lateMinutes > 30 && (
                <p className="text-red-300">
                  ⚠️ تجاوز الحد اليومي (30 دقيقة) = خصم إضافي
                </p>
              )}
            </TooltipContent>
          </Tooltip>
        ) : (
          <span className="text-green-600 text-sm">✓ في الموعد</span>
        )}
      </td>

      {/* الإضافي */}
      <td className="px-4 py-3">
        {record.overtimeMinutes > 0 ? (
          <Tooltip>
            <TooltipTrigger>
              <Badge className="bg-blue-500 gap-1 cursor-help">
                <TrendingUp className="w-3 h-3" />
                +{record.overtimeMinutes} د
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              <p>عمل {record.overtimeMinutes} دقيقة إضافية</p>
              <p className="text-green-300">
                = {Math.floor(record.overtimeMinutes / 60)} ساعة و {record.overtimeMinutes % 60} دقيقة
              </p>
              {record.isPeakDay && (
                <p className="text-purple-300">× 1.5 (يوم ذروة)</p>
              )}
            </TooltipContent>
          </Tooltip>
        ) : (
          <span className="text-muted-foreground text-sm">---</span>
        )}
      </td>

      {/* السماح المستخدم */}
      <td className="px-4 py-3">
        {record.graceMinutesUsed > 0 ? (
          <Tooltip>
            <TooltipTrigger>
              <Badge variant="outline" className="gap-1 cursor-help">
                <Timer className="w-3 h-3" />
                {record.graceMinutesUsed} د
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              <p>استخدم {record.graceMinutesUsed} دقيقة من رصيد السماح الشهري</p>
              <p className="text-green-300">هذه الدقائق لم تُخصم منه</p>
            </TooltipContent>
          </Tooltip>
        ) : (
          <span className="text-muted-foreground text-sm">---</span>
        )}
      </td>

      {/* الحالة */}
      <td className="px-4 py-3">
        <Tooltip>
          <TooltipTrigger>
            <Badge 
              variant={statusInfo.color as any}
              className="gap-1 cursor-help"
            >
              {statusInfo.icon}
              {statusInfo.text}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>{statusInfo.explanation}</p>
          </TooltipContent>
        </Tooltip>
      </td>
    </tr>
  );
}

/**
 * رأس جدول الحضور مع توضيحات لكل عمود
 */
export function AttendanceTableHeader({ showEmployee = false }: { showEmployee?: boolean }) {
  return (
    <thead className="bg-muted/50 text-muted-foreground text-sm">
      <tr>
        <th className="px-4 py-3 text-right">
          <Tooltip>
            <TooltipTrigger className="flex items-center gap-1 cursor-help">
              التاريخ
              <HelpCircle className="w-3 h-3" />
            </TooltipTrigger>
            <TooltipContent>
              <p>تاريخ يوم العمل</p>
              <p className="text-purple-300">🔥 = يوم ذروة</p>
            </TooltipContent>
          </Tooltip>
        </th>
        
        {showEmployee && (
          <th className="px-4 py-3 text-right">الموظف</th>
        )}
        
        <th className="px-4 py-3 text-right">
          <Tooltip>
            <TooltipTrigger className="flex items-center gap-1 cursor-help">
              <LogIn className="w-4 h-4" />
              الحضور
              <HelpCircle className="w-3 h-3" />
            </TooltipTrigger>
            <TooltipContent>
              <p>وقت تسجيل الحضور</p>
              <p className="text-orange-300">برتقالي = متأخر</p>
              <p className="text-green-300">أخضر = في الموعد</p>
            </TooltipContent>
          </Tooltip>
        </th>
        
        <th className="px-4 py-3 text-right">
          <Tooltip>
            <TooltipTrigger className="flex items-center gap-1 cursor-help">
              <LogOut className="w-4 h-4" />
              الانصراف
              <HelpCircle className="w-3 h-3" />
            </TooltipTrigger>
            <TooltipContent>
              <p>وقت تسجيل الانصراف</p>
              <p className="text-blue-300">أزرق = عمل إضافي</p>
            </TooltipContent>
          </Tooltip>
        </th>
        
        <th className="px-4 py-3 text-right">
          <Tooltip>
            <TooltipTrigger className="flex items-center gap-1 cursor-help">
              <TrendingDown className="w-4 h-4" />
              التأخير
              <HelpCircle className="w-3 h-3" />
            </TooltipTrigger>
            <TooltipContent>
              <p>دقائق التأخير عن موعد الحضور الرسمي</p>
              <p className="text-blue-300">قد يُخصم من رصيد السماح أولاً</p>
            </TooltipContent>
          </Tooltip>
        </th>
        
        <th className="px-4 py-3 text-right">
          <Tooltip>
            <TooltipTrigger className="flex items-center gap-1 cursor-help">
              <TrendingUp className="w-4 h-4" />
              الإضافي
              <HelpCircle className="w-3 h-3" />
            </TooltipTrigger>
            <TooltipContent>
              <p>دقائق العمل الإضافي بعد نهاية الشيفت</p>
              <p className="text-green-300">تُحسب بمعامل 1.5 أو 2 في الإجازات</p>
            </TooltipContent>
          </Tooltip>
        </th>
        
        <th className="px-4 py-3 text-right">
          <Tooltip>
            <TooltipTrigger className="flex items-center gap-1 cursor-help">
              <Timer className="w-4 h-4" />
              السماح
              <HelpCircle className="w-3 h-3" />
            </TooltipTrigger>
            <TooltipContent>
              <p>دقائق السماح المستخدمة من الرصيد الشهري</p>
              <p className="text-blue-300">الرصيد الشهري: 120 دقيقة</p>
            </TooltipContent>
          </Tooltip>
        </th>
        
        <th className="px-4 py-3 text-right">
          <Tooltip>
            <TooltipTrigger className="flex items-center gap-1 cursor-help">
              الحالة
              <HelpCircle className="w-3 h-3" />
            </TooltipTrigger>
            <TooltipContent>
              <p>حالة اليوم:</p>
              <p className="text-green-300">حاضر = في الموعد</p>
              <p className="text-yellow-300">متأخر = تأخير أقل من 90 دقيقة</p>
              <p className="text-orange-300">نصف يوم = تأخير 61-90 دقيقة</p>
              <p className="text-red-300">غائب = لم يحضر أو تأخر +90 دقيقة</p>
            </TooltipContent>
          </Tooltip>
        </th>
      </tr>
    </thead>
  );
}
