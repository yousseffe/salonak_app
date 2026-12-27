import { describe, expect, it } from 'vitest';
import {
  formatLocalDateKey,
  getEmployeeTargetProgress,
  normalizeDailyBonusRules,
  resolveLegacyEmployeeIds,
} from '../src/lib/employeePerformance.ts';

describe('performance notification helpers', () => {
  it('uses the local calendar day instead of the UTC day', () => {
    const lateUtcDate = new Date('2026-07-30T22:30:00.000Z');
    const expectedLocalDate = [
      lateUtcDate.getFullYear(),
      String(lateUtcDate.getMonth() + 1).padStart(2, '0'),
      String(lateUtcDate.getDate()).padStart(2, '0'),
    ].join('-');

    expect(formatLocalDateKey(lateUtcDate)).toBe(expectedLocalDate);
  });

  it('keeps only valid active daily sales targets and parses employee ids', () => {
    const rules = normalizeDailyBonusRules([
      {
        id: 1,
        name: 'يومي',
        targetAmount: '1000',
        rewardAmount: '100',
        period: 'daily',
        type: 'sales_target',
        scope: 'specific',
        employeeIds: '["employee-1"]',
        isActive: 1,
      },
      {
        id: 2,
        name: 'شهري',
        targetAmount: 5000,
        rewardAmount: 500,
        period: 'monthly',
        type: 'sales_target',
        scope: 'all',
        employeeIds: [],
        isActive: true,
      },
      {
        id: 3,
        name: 'متوقف',
        targetAmount: 500,
        rewardAmount: 50,
        period: 'daily',
        type: 'sales_target',
        scope: 'all',
        employeeIds: [],
        isActive: false,
      },
    ]);

    expect(rules).toHaveLength(1);
    expect(rules[0].employeeIds).toEqual(['employee-1']);
    expect(rules[0].targetAmount).toBe(1000);
  });

  it('counts every reached target and displays the next target', () => {
    const rules = normalizeDailyBonusRules([
      {
        id: 1,
        name: 'هدف الكل',
        targetAmount: 500,
        rewardAmount: 50,
        period: 'daily',
        type: 'sales_target',
        scope: 'all',
        employeeIds: [],
        isActive: true,
      },
      {
        id: 2,
        name: 'هدف خاص',
        targetAmount: 1000,
        rewardAmount: 150,
        period: 'daily',
        type: 'sales_target',
        scope: 'specific',
        employeeIds: ['employee-1'],
        isActive: true,
      },
      {
        id: 3,
        name: 'هدف خاص أعلى',
        targetAmount: 1500,
        rewardAmount: 250,
        period: 'daily',
        type: 'sales_target',
        scope: 'specific',
        employeeIds: ['employee-1'],
        isActive: true,
      },
    ]);

    const progress = getEmployeeTargetProgress('employee-1', 1200, rules);

    expect(progress.reachedRules.map((rule) => rule.id)).toEqual([1, 2]);
    expect(progress.displayRule?.id).toBe(3);
    expect(progress.progress).toBe(80);
    expect(progress.rewardAmount).toBe(200);
  });

  it('does not apply a target assigned to another employee', () => {
    const rules = normalizeDailyBonusRules([
      {
        id: 1,
        name: 'هدف خاص',
        targetAmount: 100,
        rewardAmount: 10,
        period: 'daily',
        type: 'sales_target',
        scope: 'specific',
        employeeIds: ['employee-2'],
        isActive: true,
      },
    ]);

    expect(getEmployeeTargetProgress('employee-1', 1000, rules).applicableRules).toHaveLength(0);
  });

  it('repairs a UUID that an older form truncated with parseInt', () => {
    const employeeIds = [
      '3b15aeaa-54cf-4109-a498-c6d2c4caec5e',
      '39f308ca-7aef-40e0-8a78-a6d0b5e3edd7',
      '561e5a4d-a6f7-41c1-97d7-b68316320972',
    ];

    expect(resolveLegacyEmployeeIds('[3]', employeeIds)).toEqual([
      '3b15aeaa-54cf-4109-a498-c6d2c4caec5e',
    ]);
    expect(resolveLegacyEmployeeIds('[39]', employeeIds)).toEqual([
      '39f308ca-7aef-40e0-8a78-a6d0b5e3edd7',
    ]);
    expect(resolveLegacyEmployeeIds('[561]', employeeIds)).toEqual([
      '561e5a4d-a6f7-41c1-97d7-b68316320972',
    ]);
  });

  it('does not guess when a truncated id could refer to multiple employees', () => {
    expect(resolveLegacyEmployeeIds([3], ['3b15-a', '3c20-b'])).toEqual([3]);
  });
});
