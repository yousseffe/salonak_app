import type { BonusRuleData } from '@/lib/ipc-api';

export type NormalizedBonusRule = BonusRuleData & {
  employeeIds: Array<string | number>;
};

export interface EmployeeTargetProgress {
  applicableRules: NormalizedBonusRule[];
  reachedRules: NormalizedBonusRule[];
  displayRule: NormalizedBonusRule | null;
  progress: number;
  rewardAmount: number;
}

export const formatLocalDateKey = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

export const resolveLegacyEmployeeIds = (
  storedIds: unknown,
  availableEmployeeIds: string[],
): Array<string | number> => {
  let parsedIds = storedIds;

  if (typeof parsedIds === 'string') {
    try {
      parsedIds = JSON.parse(parsedIds);
    } catch {
      parsedIds = [];
    }
  }

  const ids = Array.isArray(parsedIds)
    ? parsedIds
    : parsedIds == null
      ? []
      : [parsedIds];

  return ids.map((storedId) => {
    if (availableEmployeeIds.some((id) => id === String(storedId))) {
      return String(storedId);
    }

    // Older versions used parseInt(UUID), so UUIDs beginning with a digit
    // were accidentally stored as a short number (for example "3b15…" → 3).
    const legacyNumber = typeof storedId === 'number'
      ? storedId
      : /^\d+$/.test(String(storedId))
        ? Number(storedId)
        : null;
    if (legacyNumber === null) return storedId;

    const matches = availableEmployeeIds.filter(
      (employeeId) => Number.parseInt(employeeId, 10) === legacyNumber,
    );

    return matches.length === 1 ? matches[0] : storedId;
  });
};

export const normalizeDailyBonusRules = (
  rawRules: unknown,
  availableEmployeeIds: string[] = [],
): NormalizedBonusRule[] => {
  if (!Array.isArray(rawRules)) return [];

  return rawRules
    .map((item: any) => {
      const plain = item?.dataValues ? item.dataValues : item;
      const employeeIds = resolveLegacyEmployeeIds(
        plain?.employeeIds,
        availableEmployeeIds,
      );

      return {
        ...plain,
        targetAmount: Number(plain?.targetAmount) || 0,
        rewardAmount: Number(plain?.rewardAmount) || 0,
        employeeIds,
      } as NormalizedBonusRule;
    })
    .filter((rule) => {
      const isActive = rule.isActive === true || (rule.isActive as any) === 1 || (rule.isActive as any) === '1';
      return isActive
        && rule.type === 'sales_target'
        && rule.period === 'daily'
        && rule.targetAmount > 0;
    });
};

export const getEmployeeTargetProgress = (
  employeeId: string,
  salesValue: number,
  rules: NormalizedBonusRule[],
): EmployeeTargetProgress => {
  const sales = Math.max(0, Number(salesValue) || 0);
  const applicableRules = rules
    .filter((rule) => {
      if (rule.scope === 'all') return true;
      if (rule.scope !== 'specific') return false;

      return rule.employeeIds.some((id) => String(id) === String(employeeId));
    })
    .sort((a, b) => a.targetAmount - b.targetAmount);

  const reachedRules = applicableRules.filter((rule) => sales >= rule.targetAmount);
  const nextRule = applicableRules.find((rule) => sales < rule.targetAmount);
  const displayRule = nextRule || reachedRules.at(-1) || null;
  const progress = displayRule
    ? Math.min(100, Math.max(0, (sales / displayRule.targetAmount) * 100))
    : 0;

  return {
    applicableRules,
    reachedRules,
    displayRule,
    progress,
    rewardAmount: reachedRules.reduce((total, rule) => total + rule.rewardAmount, 0),
  };
};
