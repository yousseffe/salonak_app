import React, { useEffect, useMemo } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useEmployees } from '@/contexts/EmployeeContext';
import { formatCurrency } from '@/lib/translations';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import {
  bonusApi,
  incentiveApi,
  salaryReportApi,
  type IncentiveData,
} from '@/lib/ipc-api';
import {
  formatLocalDateKey,
  getEmployeeTargetProgress,
  normalizeDailyBonusRules,
} from '@/lib/employeePerformance';

interface AutomaticAchievement {
  id: string;
  employeeName: string;
  title: string;
  detail: string;
  amount: number;
  sortTime: number;
}

const incentiveTitle = (incentive: IncentiveData) => {
  if (incentive.type === 'commitment') return 'مكافأة الالتزام';
  if (incentive.type === 'peak-days') return 'حافز أيام الذروة';
  if (incentive.type === 'overtime') return 'حافز العمل الإضافي';
  if (incentive.type === 'holiday-overtime') return 'حافز إضافي الإجازة';
  return 'حافز تلقائي';
};

const EmployeePerformanceDropdown = () => {
  const { employees, activeEmployees, isLoading: employeesLoading } = useEmployees();
  const today = formatLocalDateKey();
  const currentMonth = today.slice(0, 7);
  const currentMonthLabel = new Date(`${currentMonth}-01T00:00:00`).toLocaleDateString('ar-EG', {
    month: 'long',
    year: 'numeric',
  });
  const employeeIds = useMemo(
    () => activeEmployees
      .map((employee) => employee.id || (employee as any)._id)
      .filter(Boolean)
      .map(String),
    [activeEmployees],
  );

  const {
    data,
    error,
    isFetching,
    isPending,
    refetch,
  } = useQuery({
    queryKey: ['employee-performance', currentMonth, today, employeeIds.join(',')],
    enabled: !employeesLoading,
    staleTime: 5_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const requests = [
        bonusApi.getRules(),
        incentiveApi.getAll({ month: currentMonth }),
        ...employeeIds.map((employeeId) => salaryReportApi.getDailyReport(employeeId, today)),
      ];
      const results = await Promise.allSettled(requests);
      const failedRequestCount = results.filter((result) => result.status === 'rejected').length;

      if (failedRequestCount === results.length) {
        throw new Error('تعذر تحميل الحوافز التلقائية');
      }

      const rulesResult = results[0];
      const rules = normalizeDailyBonusRules(
        rulesResult.status === 'fulfilled' ? rulesResult.value : [],
        employeeIds,
      );
      const incentivesResult = results[1];
      const automaticIncentives = incentivesResult.status === 'fulfilled'
        && Array.isArray(incentivesResult.value)
        ? incentivesResult.value.filter(
          (incentive: IncentiveData) => (
            incentive.isAutoCalculated
            && incentive.month === currentMonth
          ),
        )
        : [];
      const stats: Record<string, any> = {};

      employeeIds.forEach((employeeId, index) => {
        const reportResult = results[index + 2];
        if (reportResult?.status === 'fulfilled' && reportResult.value) {
          stats[employeeId] = reportResult.value;
        }
      });

      return { rules, stats, automaticIncentives, failedRequestCount };
    },
  });

  const achievements = useMemo<AutomaticAchievement[]>(() => {
    const storedAchievements = (data?.automaticIncentives || []).map(
      (incentive: IncentiveData) => {
        const employee = employees.find(
          (item) => String(item.id || (item as any)._id) === String(incentive.employeeId),
        );
        const monthLabel = incentive.month
          ? new Date(`${incentive.month}-01T00:00:00`).toLocaleDateString('ar-EG', {
            month: 'long',
            year: 'numeric',
          })
          : '';

        return {
          id: `stored-${incentive.id}`,
          employeeName: employee?.name || 'موظف',
          title: incentiveTitle(incentive),
          detail: incentive.description || monthLabel,
          amount: Number(incentive.amount) || 0,
          sortTime: new Date(incentive.createdAt || `${incentive.month}-01`).getTime(),
        };
      },
    );

    const salesAchievements = activeEmployees.flatMap((employee) => {
      const employeeId = String(employee.id || (employee as any)._id);
      const sales = Number(data?.stats?.[employeeId]?.summary?.totalSales) || 0;
      const progress = getEmployeeTargetProgress(employeeId, sales, data?.rules || []);

      return progress.reachedRules.map((rule) => ({
        id: `sales-${today}-${employeeId}-${rule.id}`,
        employeeName: employee.name,
        title: rule.name || 'هدف المبيعات اليومي',
        detail: `تم تحقيق الهدف اليوم`,
        amount: Number(rule.rewardAmount) || 0,
        sortTime: new Date(`${today}T23:59:59`).getTime(),
      }));
    });

    return [...salesAchievements, ...storedAchievements]
      .sort((a, b) => b.sortTime - a.sortTime);
  }, [activeEmployees, data, employees, today]);

  const employeePerformance = useMemo(
    () => activeEmployees.map((employee) => {
      const employeeId = String(employee.id || (employee as any)._id);
      const sales = Number(data?.stats?.[employeeId]?.summary?.totalSales) || 0;
      const commission = Number(data?.stats?.[employeeId]?.summary?.totalCommission) || 0;

      return {
        employeeId,
        employee,
        sales,
        commission,
        target: getEmployeeTargetProgress(employeeId, sales, data?.rules || []),
      };
    }),
    [activeEmployees, data],
  );

  const loading = employeesLoading || (isPending && !data);
  const hasPartialError = (data?.failedRequestCount || 0) > 0;
  const hasAchievements = achievements.length > 0;

  useEffect(() => {
    const latestAchievement = achievements[0];
    if (!latestAchievement) return;

    if (sessionStorage.getItem('last-automatic-incentive-notification') === latestAchievement.id) {
      return;
    }

    toast.success('تم تحقيق حافز تلقائي 🎉', {
      id: latestAchievement.id,
      description: `${latestAchievement.employeeName} — ${latestAchievement.title}`,
      duration: 8_000,
    });
    sessionStorage.setItem('last-automatic-incentive-notification', latestAchievement.id);
  }, [achievements]);

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open && !employeesLoading) void refetch();
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            'relative h-12 shrink-0 gap-2 rounded-2xl border-dashed px-4 transition-all',
            hasAchievements
              ? 'border-emerald-500/60 bg-emerald-500/10 hover:bg-emerald-500/15'
              : 'border-accent/20 hover:border-accent hover:bg-accent/5',
          )}
          aria-label={
            hasAchievements
              ? `يوجد ${achievements.length} حافز تلقائي محقق`
              : 'عرض الحوافز التلقائية'
          }
        >
          <div
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-xl transition-colors',
              hasAchievements ? 'bg-emerald-600 text-white' : 'bg-accent/10 text-accent',
            )}
          >
            <Award className="h-4 w-4" />
          </div>
          <span className="font-bold">الأداء والحوافز</span>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />

          {hasAchievements && (
            <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-black text-white shadow-sm ring-2 ring-background">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-40" />
              <span className="relative">
                {achievements.length > 99 ? '99+' : achievements.length}
              </span>
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="w-[min(34rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border-emerald-500/20 p-0 shadow-2xl"
        align="end"
        sideOffset={8}
        collisionPadding={16}
      >
        <DropdownMenuLabel className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <span className="block font-black">الأداء والحوافز</span>
            <span className="text-[10px] font-medium text-muted-foreground">
              ملخص {currentMonthLabel} فقط
            </span>
          </div>
          <div className="flex items-center gap-1">
            {hasAchievements && (
              <Badge className="border-0 bg-emerald-600 text-[10px] text-white hover:bg-emerald-600">
                {achievements.length}
              </Badge>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={(event) => {
                event.preventDefault();
                void refetch();
              }}
              disabled={isFetching || employeesLoading}
              aria-label="تحديث الحوافز التلقائية"
              title="تحديث"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
            </Button>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="m-0" />

        {(error || hasPartialError) && !loading && (
          <div className="m-3 flex items-center gap-2 rounded-xl bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="flex-1">تعذر تحديث بعض الحوافز</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[10px]"
              onClick={(event) => {
                event.preventDefault();
                void refetch();
              }}
            >
              حاول تاني
            </Button>
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            <RefreshCw className="mx-auto mb-2 h-6 w-6 animate-spin opacity-40" />
            جاري تحميل الحوافز...
          </div>
        ) : (
          <ScrollArea
            className="max-h-[min(560px,70vh)]"
            style={{
              height: Math.min(
                Math.max(220, (achievements.length * 82) + (employeePerformance.length * 154) + 100),
                560,
              ),
            }}
          >
            <div className="space-y-4 p-3">
              <section>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h3 className="flex items-center gap-2 text-xs font-black">
                    <Award className="h-4 w-4 text-emerald-600" />
                    الحوافز التلقائية المحققة
                  </h3>
                  <Badge variant="outline" className="text-[10px]">
                    {achievements.length}
                  </Badge>
                </div>

                {achievements.length === 0 ? (
                  <div className="rounded-xl bg-muted/40 p-4 text-center text-xs text-muted-foreground">
                    لا توجد حوافز محققة حتى الآن
                  </div>
                ) : (
                  <div className="space-y-2">
                    {achievements.map((achievement) => (
                      <div
                        key={achievement.id}
                        className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                          <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-black">{achievement.employeeName}</p>
                          <p className="truncate text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {achievement.title}
                          </p>
                          {achievement.detail && (
                            <p className="truncate text-[10px] text-muted-foreground">
                              {achievement.detail}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-sm font-black text-emerald-600">
                          +{formatCurrency(achievement.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <DropdownMenuSeparator className="my-1" />

              <section>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h3 className="flex items-center gap-2 text-xs font-black">
                    <TrendingUp className="h-4 w-4 text-accent" />
                    أداء الموظفين اليوم
                  </h3>
                  <Badge variant="outline" className="text-[10px]">
                    {employeePerformance.length} موظف
                  </Badge>
                </div>

                {employeePerformance.length === 0 ? (
                  <div className="rounded-xl bg-muted/40 p-4 text-center text-xs text-muted-foreground">
                    لا يوجد موظفون نشطون
                  </div>
                ) : (
                  <div className="space-y-2">
                    {employeePerformance.map(({ employeeId, employee, sales, commission, target }) => {
                      const targetRule = target.displayRule;
                      const targetReached = target.reachedRules.length > 0;

                      return (
                        <div
                          key={employeeId}
                          className={cn(
                            'rounded-xl border p-3',
                            targetReached
                              ? 'border-emerald-500/25 bg-emerald-500/5'
                              : 'border-border/60 bg-card',
                          )}
                        >
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <div
                                className={cn(
                                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black',
                                  targetReached
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-accent/10 text-accent',
                                )}
                              >
                                {employee.name?.charAt(0) || 'م'}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-black">{employee.name}</p>
                                <p className="truncate text-[10px] text-muted-foreground">
                                  {employee.position || 'موظف'}
                                </p>
                              </div>
                            </div>
                            {targetReached && (
                              <Badge className="gap-1 border-0 bg-emerald-600 text-[10px] text-white hover:bg-emerald-600">
                                <CheckCircle2 className="h-3 w-3" />
                                حقق {target.reachedRules.length > 1
                                  ? `${target.reachedRules.length} أهداف`
                                  : 'الهدف'}
                              </Badge>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="rounded-lg bg-muted/50 p-2">
                              <p className="text-[10px] text-muted-foreground">مبيعات اليوم</p>
                              <p className="text-sm font-black text-accent">{formatCurrency(sales)}</p>
                            </div>
                            <div className="rounded-lg bg-muted/50 p-2">
                              <p className="text-[10px] text-muted-foreground">عمولة اليوم</p>
                              <p className="text-sm font-black text-emerald-600">{formatCurrency(commission)}</p>
                            </div>
                          </div>

                          {targetRule && (
                            <div className="mt-3 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className="flex min-w-0 items-center gap-1 text-muted-foreground">
                                  <Target className="h-3 w-3 shrink-0" />
                                  <span className="truncate">{targetRule.name || 'الهدف اليومي'}</span>
                                </span>
                                <span className="shrink-0 font-black text-accent">
                                  {Math.round(target.progress)}%
                                </span>
                              </div>
                              <Progress
                                value={target.progress}
                                className="h-1.5 bg-muted"
                                indicatorClassName={targetReached ? 'bg-emerald-500' : 'bg-accent'}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </ScrollArea>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default EmployeePerformanceDropdown;
