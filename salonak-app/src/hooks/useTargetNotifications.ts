import { toLocalDateString } from '@/lib/localDate';
import { useState, useEffect, useCallback } from 'react';
import { useEmployees } from '@/contexts/EmployeeContext';
import { salaryReportApi, bonusApi, BonusRuleData } from '@/lib/ipc-api';

export interface TargetNotification {
  id: string;
  employeeId: string;
  employeeName: string;
  targetAmount: number;
  currentSales: number;
  rewardAmount: number;
  type: 'target_reached';
}

export const useTargetNotifications = () => {
  const { activeEmployees } = useEmployees();
  const [notifications, setNotifications] = useState<TargetNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const checkTargets = useCallback(async () => {
    if (activeEmployees.length === 0) {
      console.log('[TargetNotifications] No active employees');
      return;
    }
    
    setLoading(true);
    try {
      const today = toLocalDateString();
      console.log('[TargetNotifications] Checking targets for date:', today);
      
      let rules: BonusRuleData[] = [];
      try {
        rules = await bonusApi.getRules();
        console.log('[TargetNotifications] Got bonus rules:', rules?.length, rules);
      } catch (e) {
        console.error('[TargetNotifications] Failed to fetch bonus rules:', e);
        setNotifications([]);
        return;
      }

      // Accept ALL active bonus rules, not just daily sales_target
      const activeTargets = rules.filter(r => r.isActive);
      console.log('[TargetNotifications] Active rules:', activeTargets.length, activeTargets);

      // Also try daily sales targets specifically
      const dailyTargets = rules.filter(r => r.isActive && r.period === 'daily' && r.type === 'sales_target');
      console.log('[TargetNotifications] Daily sales targets:', dailyTargets.length, dailyTargets);

      // Use all active rules if no daily targets found
      const targetsToCheck = dailyTargets.length > 0 ? dailyTargets : activeTargets;

      if (targetsToCheck.length === 0) {
        console.log('[TargetNotifications] No active target rules found');
        setNotifications([]);
        return;
      }

      const reachedTargets: TargetNotification[] = [];

      for (const emp of activeEmployees) {
        const id = emp.id || (emp as any)._id;
        
        // Find matching target for this employee
        const targetRule = targetsToCheck.find(r => {
          if (r.scope === 'specific') {
            const empIds = r.employeeIds || [];
            return empIds.some((eid: any) => String(eid) === String(id));
          }
          return r.scope === 'all';
        });

        console.log(`[TargetNotifications] Employee ${emp.name} (${id}):`, {
          targetRule: targetRule ? { target: targetRule.targetAmount, reward: targetRule.rewardAmount, scope: targetRule.scope } : 'none'
        });

        if (targetRule) {
          try {
            const report = await salaryReportApi.getDailyReport(id, today);
            const sales = report?.summary?.totalSales || 0;
            console.log(`[TargetNotifications] ${emp.name} sales: ${sales}, target: ${targetRule.targetAmount}, reached: ${sales >= targetRule.targetAmount}`);

            if (sales >= targetRule.targetAmount) {
              reachedTargets.push({
                id: `target-${id}-${today}`,
                employeeId: id,
                employeeName: emp.name,
                targetAmount: targetRule.targetAmount,
                currentSales: sales,
                rewardAmount: targetRule.rewardAmount,
                type: 'target_reached'
              });
            }
          } catch (e) {
            console.error(`[TargetNotifications] Failed to fetch report for employee ${emp.name} (${id}):`, e);
          }
        }
      }

      console.log('[TargetNotifications] Final notifications:', reachedTargets.length, reachedTargets);
      setNotifications(reachedTargets);
    } catch (error) {
      console.error('[TargetNotifications] Failed to check targets:', error);
    } finally {
      setLoading(false);
    }
  }, [activeEmployees]);

  useEffect(() => {
    checkTargets();
    const interval = setInterval(checkTargets, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [checkTargets]);

  return { notifications, loading, refresh: checkTargets };
};
