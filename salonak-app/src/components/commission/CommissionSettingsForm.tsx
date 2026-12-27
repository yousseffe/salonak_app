import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { commissionApi } from '@/lib/ipc-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, Save, Settings } from 'lucide-react';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

const commissionSchema = z.object({
  salaryType: z.enum(['salary_only', 'commission_only', 'salary_plus_commission']),
  fixedSalary: z.coerce.number().min(0, 'المرتب يجب أن يكون 0 أو أكثر'),
  salaryPeriod: z.enum(['daily', 'weekly', 'monthly']),
  // Legacy fields (kept for backward compatibility)
  commissionPeriod: z.enum(['daily', 'monthly']).optional(),
  salaryThreshold: z.coerce.number().min(0).optional(),
  commissionOnExcess: z.coerce.number().min(0).optional(),
  defaultCommissionType: z.any().optional(),
  defaultCommissionValue: z.any().optional(),
  defaultProductCommission: z.any().optional(),
  deductionFullDayValue: z.coerce.number().min(0, 'قيمة اليوم الكامل مطلوبة'),
  deductionHalfDayValue: z.coerce.number().min(0, 'قيمة نصف اليوم مطلوبة'),
});

interface CommissionSettingsFormProps {
  employeeId: string;
  onUpdate?: () => void;
}

export const CommissionSettingsForm: React.FC<CommissionSettingsFormProps> = ({ employeeId, onUpdate }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const form = useForm<z.infer<typeof commissionSchema>>({
    resolver: zodResolver(commissionSchema),
    defaultValues: {
      salaryType: 'commission_only',
      fixedSalary: 0,
      salaryPeriod: 'monthly',
      commissionPeriod: 'monthly',
      salaryThreshold: 0,
      commissionOnExcess: 0,
      deductionFullDayValue: 0,
      deductionHalfDayValue: 0,
    },
  });

  const salaryType = form.watch('salaryType');

  useEffect(() => {
    loadSettings();
  }, [employeeId]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const settings = await commissionApi.getSettings(employeeId);
      form.reset({
        salaryType: settings.salaryType || 'commission_only',
        fixedSalary: settings.fixedSalary || 0,
        salaryPeriod: settings.salaryPeriod || settings.commissionPeriod || 'monthly',
        commissionPeriod: settings.commissionPeriod || 'monthly',
        salaryThreshold: settings.salaryThreshold || settings.fixedSalary || 0,
        commissionOnExcess: settings.commissionOnExcess || 0,
        deductionFullDayValue: settings.deductionFullDayValue || 0,
        deductionHalfDayValue: settings.deductionHalfDayValue || 0,
        // Preserve values even if not editing them
        defaultCommissionType: settings.defaultCommissionType,
        defaultCommissionValue: settings.defaultCommissionValue,
        defaultProductCommission: settings.defaultProductCommission,
      });
    } catch (error) {
      toast.error('فشل تحميل إعدادات العمولة');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (values: z.infer<typeof commissionSchema>) => {
    try {
      setSaving(true);

      // Map new salaryType to legacy type for backward compatibility
      let legacyType = 'commission';
      if (values.salaryType === 'salary_only') legacyType = 'salary';
      else if (values.salaryType === 'salary_plus_commission') legacyType = 'both';

      // Prepare update payload
      const updateData = {
        ...values,
        type: legacyType,
        // Ensure fixedSalary is 0 if commission_only
        fixedSalary: values.salaryType === 'commission_only' ? 0 : values.fixedSalary,
        // Ensure commission values are reset if salary_only (optional, but cleaner)
        // defaultCommissionValue: values.salaryType === 'salary_only' ? 0 : values.defaultCommissionValue
      };

      await commissionApi.updateSettings(employeeId, updateData as any);
      toast.success('تم تحديث إعدادات العمولة بنجاح');
      if (onUpdate) onUpdate();

      // Refresh current page data
      loadSettings();
    } catch (error) {
      toast.error('فشل تحديث الإعدادات');
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center p-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl flex items-center gap-2">
          <Settings className="h-6 w-6" />
          إعدادات نظام الراتب
        </CardTitle>
        <CardDescription className="text-base mt-3 font-medium text-foreground">
          حدد نوع الراتب (ثابت أو عمولة). لتخصيص العمولات للخدمات والمنتجات، استخدم الجداول في الأسفل.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

            <FormField
              control={form.control}
              name="salaryType"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>نوع النظام</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="grid grid-cols-1 md:grid-cols-3 gap-4"
                    >
                      <FormItem className="flex items-center space-x-3 space-x-reverse space-y-0 rounded-md border p-4 hover:bg-muted/50 transition-colors">
                        <FormControl>
                          <RadioGroupItem value="salary_only" />
                        </FormControl>
                        <div className="space-y-1 pr-2">
                          <FormLabel className="font-normal block cursor-pointer">
                            مرتب ثابت فقط
                          </FormLabel>
                          <FormDescription>
                            راتب شهري ثابت فقط.
                          </FormDescription>
                        </div>
                      </FormItem>
                      <FormItem className="flex items-center space-x-3 space-x-reverse space-y-0 rounded-md border p-4 hover:bg-muted/50 transition-colors">
                        <FormControl>
                          <RadioGroupItem value="commission_only" />
                        </FormControl>
                        <div className="space-y-1 pr-2">
                          <FormLabel className="font-normal block cursor-pointer">
                            عمولة (الكل)
                          </FormLabel>
                          <FormDescription>
                            الدخل يعتمد كلياً على نسبة من الخدمات والمنتجات.
                          </FormDescription>
                        </div>
                      </FormItem>
                      <FormItem className="flex items-center space-x-3 space-x-reverse space-y-0 rounded-md border p-4 hover:bg-muted/50 transition-colors">
                        <FormControl>
                          <RadioGroupItem value="salary_plus_commission" />
                        </FormControl>
                        <div className="space-y-1 pr-2">
                          <FormLabel className="font-normal block cursor-pointer">
                            مرتب + عمولة
                          </FormLabel>
                          <FormDescription>
                            راتب أساسي + عمولة إضافية.
                          </FormDescription>
                        </div>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Fields relevant to Salary */}
              {(salaryType === 'salary_only' || salaryType === 'salary_plus_commission') && (
                <FormField
                  control={form.control}
                  name="fixedSalary"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>المرتب الثابت (الأساسي)</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">ج.م</span>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {/* Salary Period - فترة القبض */}
              <FormField
                control={form.control}
                name="salaryPeriod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>فترة القبض</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="اختر فترة القبض" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="daily">
                          <span className="font-bold">يومي</span> (شغل اليوم، قبض اليوم)
                        </SelectItem>
                        <SelectItem value="weekly">
                          <span className="font-bold">أسبوعي</span> (شغل الأسبوع، قبض الأسبوع)
                        </SelectItem>
                        <SelectItem value="monthly">
                          <span className="font-bold">شهري</span> (شغل الشهر، قبض الشهر)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription className="text-xs">
                      فترة القبض تؤثر على طريقة عرض الملخص فقط
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* SALARY + COMMISSION INFO */}
            {salaryType === 'salary_plus_commission' && (
              <div className="space-y-4 border rounded-md p-4 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950 dark:to-pink-950">
                <h4 className="font-medium text-sm flex items-center gap-2">
                  <span className="w-1 h-4 bg-purple-600 rounded-full"></span>
                  كيفية حساب العمولة (مرتب + عمولة)
                </h4>
                <div className="bg-blue-50 dark:bg-blue-950 p-3 rounded text-sm space-y-2">
                  <p className="font-semibold">📌 قاعدة الحساب:</p>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground mr-2">
                    <li>يتم حساب إجمالي الشغل</li>
                    <li>يتم خصم المرتب الأساسي من إجمالي الشغل</li>
                    <li>العمولة تُحسب فقط على الفرق (ما زاد عن المرتب)</li>
                    <li>إذا كان إجمالي الشغل ≤ المرتب الأساسي → العمولة = 0</li>
                  </ul>
                  <div className="mt-3 p-2 bg-white/50 dark:bg-black/20 rounded text-xs font-mono">
                    <code>المبلغ المستحق للعمولة = max(0, إجمالي الشغل − المرتب الأساسي)</code>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  💡 نسب العمولة تُحدد في جدول "عمولات الخدمات" بالأسفل لكل خدمة على حدة.
                </div>
              </div>
            )}

            {/* DEDUCTION VALUES SECTION */}
            <div className="space-y-4 border rounded-md p-4 bg-orange-50/50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-900">
              <h4 className="font-medium text-sm flex items-center gap-2 text-orange-800 dark:text-orange-300">
                <span className="w-1 h-4 bg-orange-500 rounded-full"></span>
                قيم خصم الغياب (منفصلة عن الراتب)
              </h4>
              <p className="text-xs text-muted-foreground mb-4">
                هذه القيم تستخدم فقط عند تطبيق خصم (يوم كامل أو نصف يوم) على الموظف. لا علاقة لها بالراتب الأساسي.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="deductionFullDayValue"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>قيمة اليوم الكامل (للخصم)</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <FormControl>
                            <Input type="number" {...field} placeholder="0" />
                          </FormControl>
                          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">ج.م</span>
                        </div>
                      </FormControl>
                      <FormDescription>
                        المبلغ الذي سيتم خصمه عند غياب يوم كامل أو عقوبة يوم كامل.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deductionHalfDayValue"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>قيمة نصف اليوم (للخصم)</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <FormControl>
                            <Input type="number" {...field} placeholder="0" />
                          </FormControl>
                          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">ج.م</span>
                        </div>
                      </FormControl>
                      <FormDescription>
                        المبلغ الذي سيتم خصمه عند احتساب نصف يوم عمل.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <Button type="submit" disabled={saving} className="min-w-[120px]">
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    جاري الحفظ
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    حفظ إعدادات الراتب
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card >
  );
};
