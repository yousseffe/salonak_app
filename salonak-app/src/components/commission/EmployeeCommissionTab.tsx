import React from 'react';
import { CommissionSettingsForm } from './CommissionSettingsForm';
import { ServiceCommissionTable } from './ServiceCommissionTable';
import { ProductCommissionTable } from './ProductCommissionTable';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Percent, Scissors, ShoppingBag } from 'lucide-react';

interface EmployeeCommissionTabProps {
  employeeId: string;
  onUpdate?: () => void;
}

export const EmployeeCommissionTab: React.FC<EmployeeCommissionTabProps> = ({ employeeId, onUpdate }) => {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">

      {/* 1. General Salary & System Configuration */}
      <CommissionSettingsForm employeeId={employeeId} onUpdate={onUpdate} />

      {/* 2. Detailed Commission Configuration (Matrix) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <Percent className="h-5 w-5" />
            تخصيص العمولات
          </CardTitle>
          <CardDescription>
            حدد نسبة أو قيمة العمولة لكل خدمة أو منتج على حدة.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 md:p-6">
          <Tabs defaultValue="services" className="w-full">
            <div className="px-4 md:px-0">
              <TabsList className="w-full justify-start h-auto p-1 bg-muted/50 mb-4">
                <TabsTrigger value="services" className="flex-1 max-w-[200px] gap-2 py-2">
                  <Scissors className="h-4 w-4" />
                  الخدمات
                </TabsTrigger>
                <TabsTrigger value="products" className="flex-1 max-w-[200px] gap-2 py-2">
                  <ShoppingBag className="h-4 w-4" />
                  المنتجات
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="services" className="mt-0 space-y-4 px-2 md:px-0">
              <div className="bg-blue-50 dark:bg-blue-950/30 p-4 rounded-lg text-sm mb-4 mx-2 md:mx-0">
                <p className="font-semibold flex items-center gap-2 mb-1">
                  💡 كيفية العمل:
                </p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>قم بتحديد "نوع العمولة" (نسبة أو مبلغ) و "القيمة" أمام كل خدمة.</li>
                  <li>يتم حفظ التغييرات لكل خدمة تلقائياً عند الانتهاء من الكتابة.</li>
                  <li>يمكنك استخدام أدوات "تطبيق على الكل" في الأعلى لتحديث مجموعة خدمات دفعة واحدة.</li>
                </ul>
              </div>
              <ServiceCommissionTable employeeId={employeeId} />
            </TabsContent>

            <TabsContent value="products" className="mt-0 space-y-4 px-2 md:px-0">
              <div className="bg-orange-50 dark:bg-orange-950/30 p-4 rounded-lg text-sm mb-4 mx-2 md:mx-0">
                <p className="font-semibold flex items-center gap-2 mb-1">
                  💡 عمولة المنتجات:
                </p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>عادة ما يتم تحديد مبلغ ثابت كعمولة لكل قطعة مباعة.</li>
                  <li>يمكنك أيضاً استخدام نسبة مئوية من سعر البيع.</li>
                </ul>
              </div>
              <ProductCommissionTable employeeId={employeeId} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};
