import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Settings as SettingsIcon, 
  Printer, 
  Store, 
  Mail, 
  Save, 
  Upload, 
  Loader2,
  Receipt,
  Percent,
  Database,
  Download,
  RefreshCcw,
  AlertTriangle
} from 'lucide-react';
import { toast } from 'sonner';

import { settingsApi, backupApi, SettingsData } from '@/lib/ipc-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const SettingsPage = () => {
  const queryClient = useQueryClient();

  // Fetch Settings
  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  });

  // Fetch Printers
  const { data: printers } = useQuery({
    queryKey: ['printers'],
    queryFn: settingsApi.getPrinters,
  });

  const form = useForm<SettingsData>({
    defaultValues: settings || {},
  });

  // Update form when settings load
  useEffect(() => {
    if (settings) {
      form.reset(settings);
    }
  }, [settings, form]);

  // Update Mutation
  const updateMutation = useMutation({
    mutationFn: settingsApi.update,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('تم حفظ الإعدادات بنجاح');
    },
    onError: (error) => {
      toast.error('حدث خطأ أثناء حفظ الإعدادات');
      console.error(error);
    }
  });

  // Upload Logo Mutation
  const uploadLogoMutation = useMutation({
    mutationFn: settingsApi.uploadLogo,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      form.setValue('logoPath', data.logoPath); // Update local form state immediately
      toast.success('تم تحديث الشعار بنجاح');
    },
    onError: () => toast.error('فشل رفع الشعار')
  });

  // Backup Mutation
  const backupMutation = useMutation({
    mutationFn: backupApi.create,
    onSuccess: (data) => {
      if (data.success) {
        toast.success('تم إنشاء نسخة احتياطية بنجاح', {
            description: `المسار: ${data.path}` 
        });
      }
    },
    onError: (error) => toast.error(`فشل النسخ الاحتياطي: ${error.message}`)
  });

  // Restore Mutation
  const restoreMutation = useMutation({
    mutationFn: backupApi.restore,
    onSuccess: (data) => {
      // The app usually restarts, so this might not show, but good to have
      if (data.success) {
         toast.success('تمت الاستعادة بنجاح. سيتم إعادة تشغيل التطبيق.');
      }
    },
    onError: (error) => toast.error(`فشل الاستعادة: ${error.message}`)
  });

  const onSubmit = (data: SettingsData) => {
    // If backend returns numerical 1 or 0 for booleans, let's normalize to boolean just in case
    // Though IPC/Sequelize usually handles true/false translation on update
    console.log("Submitting settings:", data);
    updateMutation.mutate(data);
  };

  const handleLogoUpload = () => {
    uploadLogoMutation.mutate();
  };

  const handleBackup = () => {
    backupMutation.mutate();
  };

  const handleRestore = () => {
    restoreMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container max-w-5xl py-8 space-y-8 animate-fade-in" dir="rtl">
      <div>
        <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
          <SettingsIcon className="w-8 h-8 text-primary" />
          الإعدادات
        </h1>
        <p className="text-muted-foreground mt-2">
          تحكم في إعدادات التطبيق، الطباعة، وبيانات المتجر من مكان واحد.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)}>
        <Tabs defaultValue="general" className="w-full">
          <TabsList className="grid w-full grid-cols-5 lg:w-[750px] mb-8">
            <TabsTrigger value="general" className="gap-2">
              <Store className="w-4 h-4" />
              عام
            </TabsTrigger>
            <TabsTrigger value="printing" className="gap-2">
              <Printer className="w-4 h-4" />
              الطباعة
            </TabsTrigger>
            <TabsTrigger value="financial" className="gap-2">
              <Percent className="w-4 h-4" />
              المالية
            </TabsTrigger>
            <TabsTrigger value="email" className="gap-2">
              <Mail className="w-4 h-4" />
              البريد
            </TabsTrigger>
            <TabsTrigger value="backup" className="gap-2">
              <Database className="w-4 h-4" />
              النسخ
            </TabsTrigger>
          </TabsList>

          {/* General Settings */}
          <TabsContent value="general">
            <Card>
              <CardHeader>
                <CardTitle>بيانات المتجر</CardTitle>
                <CardDescription>هذه البيانات ستظهر في الفواتير والتقارير</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex flex-col md:flex-row gap-8">
                  <div className="flex-1 space-y-4">
                    <div className="space-y-2">
                      <Label>اسم المتجر</Label>
                      <Input {...form.register('shopName')} placeholder="مثال: صالونك" />
                    </div>
                    <div className="space-y-2">
                      <Label>رقم الهاتف</Label>
                      <Input {...form.register('shopPhone')} placeholder="01xxxxxxxxx" dir="ltr" className="text-right" />
                    </div>
                    <div className="space-y-2">
                      <Label>العنوان</Label>
                      <Input {...form.register('shopAddress')} placeholder="العنوان بالتفصيل" />
                    </div>
                  </div>
                  
                  {/* Logo Section */}
                  <div className="w-full md:w-1/3 flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-6 bg-muted/20">
                    <Label className="mb-4 text-center block w-full">شعار المتجر</Label>
                    {settings?.logoPath ? (
                        <div className="relative group w-32 h-32 mb-4">
                             {/* Only checking if path exists is hard in browser, assume backend returns valid or null */}
                             {/* Since we can't display local file path in browser directly due to security, 
                                 we rely on the backend possibly returning a base64 or a file:// protocol if allowed by electron config.
                                 However, for this context, using file:// might be blocked by web security unless disabled.
                                 Let's assume just showing an icon if not implementing custom protocol or base64 return.
                                 Wait, key point: The backend *saves* the path, but doesn't return base64 in 'get'. 
                                 Frontend can't show local image easily unless we use a custom protocol or backend returns base64 string for preview.
                                 
                                 Quick Fix for Preview: The specs didn't mandate live preview, but let's assume valid state.
                                 I'll show a placeholder "Logo Set" or similar if path is string.
                              */}
                             <div className="w-32 h-32 rounded-full bg-accent/10 flex items-center justify-center border-2 border-accent">
                                 <Store className="w-16 h-16 text-accent" />
                             </div>
                             <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                 <p className="text-white text-xs font-bold">تغيير</p>
                             </div>
                        </div>
                    ) : (
                        <div className="w-32 h-32 rounded-full bg-muted flex items-center justify-center mb-4">
                            <Store className="w-12 h-12 text-muted-foreground" />
                        </div>
                    )}
                    
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={handleLogoUpload}
                      disabled={uploadLogoMutation.isPending}
                      className="w-full"
                    >
                      {uploadLogoMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                      {settings?.logoPath ? 'تغيير الشعار' : 'رفع شعار'}
                    </Button>
                    <p className="text-xs text-muted-foreground mt-2 text-center">
                        {settings?.logoPath ? 'تم تعيين شعار مخصص' : 'يستخدم الشعار الافتراضي'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Printing Settings */}
          <TabsContent value="printing">
            <Card>
              <CardHeader>
                <CardTitle>إعدادات الطباعة</CardTitle>
                <CardDescription>تخصيص الطابعة وشكل الفاتورة</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <Label>الطابعة الافتراضية</Label>
                        <Select 
                            onValueChange={(val) => form.setValue('defaultPrinter', val, { shouldDirty: true })}
                            value={form.watch('defaultPrinter') || ''}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="اختر طابعة..." />
                            </SelectTrigger>
                            <SelectContent>
                                {printers?.map((p) => (
                                    <SelectItem key={p.name} value={p.name}>{p.name} {p.isDefault ? '(النظام)' : ''}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                            سيتم استخدام هذه الطابعة تلقائياً لطباعة الفواتير.
                        </p>
                    </div>

                    <div className="flex items-center space-x-4 space-x-reverse rounded-lg border p-4 bg-muted/20">
                        <div className="flex-1 space-y-1">
                            <Label>الطباعة التلقائية</Label>
                            <p className="text-sm text-muted-foreground">
                                طباعة الفاتورة مباشرة بعد الحفظ دون السؤال.
                            </p>
                        </div>
                        <Switch 
                            checked={!!form.watch('autoPrint')}
                            onCheckedChange={(checked) => form.setValue('autoPrint', checked, { shouldDirty: true })}
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label>تذييل الفاتورة (Footer)</Label>
                    <Textarea 
                        {...form.register('receiptFooter')} 
                        rows={3} 
                        placeholder="شكراً لزيارتكم..." 
                    />
                    <p className="text-xs text-muted-foreground">
                        النص الذي يظهر في أسفل الفاتورة. يمكن كتابة أكثر من سطر.
                    </p>
                </div>
                
                {/* Preview Card */}
                <div className="mt-4 p-4 border rounded-xl bg-muted/10">
                    <Label className="mb-2 block flex items-center gap-2">
                        <Receipt className="w-4 h-4" />
                        معاينة التذييل
                    </Label>
                    <div className="text-center font-mono text-sm bg-white p-4 rounded shadow-sm border border-dashed text-gray-600">
                        {form.watch('receiptFooter')?.split('\n').map((line, i) => (
                            <div key={i}>{line}</div>
                        )) || '...'}
                    </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Financial Settings */}
          <TabsContent value="financial">
            <Card>
              <CardHeader>
                <CardTitle>الإعدادات المالية</CardTitle>
                <CardDescription>الضرائب والعملة</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center space-x-4 space-x-reverse rounded-lg border p-4">
                    <div className="flex-1 space-y-1">
                        <Label>تفعيل الضريبة</Label>
                        <p className="text-sm text-muted-foreground">
                            إضافة ضريبة القيمة المضافة تلقائياً للفواتير.
                        </p>
                    </div>
                    <Switch 
                        checked={form.watch('enableTax')}
                        onCheckedChange={(checked) => form.setValue('enableTax', checked, { shouldDirty: true })}
                    />
                </div>

                {form.watch('enableTax') && (
                    <div className="space-y-2 max-w-xs animate-in slide-in-from-top-2">
                        <Label>نسبة الضريبة (%)</Label>
                        <div className="relative">
                            <Input 
                                type="number" 
                                {...form.register('taxRate', { valueAsNumber: true })} 
                                className="pl-8"
                            />
                            <Percent className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                        </div>
                    </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

           {/* Email Settings */}
           <TabsContent value="email">
            <Card>
              <CardHeader>
                <CardTitle>خادم البريد (SMTP)</CardTitle>
                <CardDescription className="text-destructive">
                    تحذير: هذه البيانات حساسة. تأكد من عدم مشاركتها.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label>Host</Label>
                        <Input {...form.register('smtpHost')} dir="ltr" />
                    </div>
                    <div className="space-y-2">
                        <Label>Port</Label>
                        <Input {...form.register('smtpPort', { valueAsNumber: true })} type="number" dir="ltr" />
                    </div>
                </div>
                <div className="space-y-2">
                    <Label>Email</Label>
                    <Input {...form.register('smtpEmail')} type="email" dir="ltr" />
                </div>
                <div className="space-y-2">
                    <Label>Password / App Key</Label>
                    <Input {...form.register('smtpPassword')} type="password" dir="ltr" />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Backup Settings */}
          <TabsContent value="backup">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Backup Card */}
                <Card className="bg-emerald-50/50 border-emerald-100">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-emerald-700">
                            <Download className="w-5 h-5" />
                            نسخ احتياطي
                        </CardTitle>
                        <CardDescription>
                            حفظ نسخة من كامل بيانات النظام (العملاء، الفواتير، المنتجات) في ملف آمن.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="p-4 bg-white rounded-lg border border-emerald-100 text-sm text-emerald-800">
                            يُنصح بعمل نسخ احتياطي بشكل أسبوعي على الأقل وحفظ الملف في مكان آمن (Google Drive أو فلاش ميموري).
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button 
                            type="button"
                            onClick={handleBackup}
                            disabled={backupMutation.isPending}
                            className="w-full bg-emerald-600 hover:bg-emerald-700"
                        >
                            {backupMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                            إنشاء نسخة احتياطية
                        </Button>
                    </CardFooter>
                </Card>

                {/* Restore Card */}
                <Card className="bg-amber-50/50 border-amber-100">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-amber-700">
                            <RefreshCcw className="w-5 h-5" />
                            استعادة بيانات
                        </CardTitle>
                        <CardDescription>
                            استرجاع البيانات من ملف نسخ احتياطي سابق.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="p-4 bg-white rounded-lg border border-amber-200 text-sm text-amber-800 flex items-start gap-2">
                            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-amber-600" />
                            <span>
                                <strong>تنبيه هام:</strong> عملية الاستعادة ستقوم بحذف جميع البيانات الحالية واستبدالها بالبيانات الموجودة في ملف النسخة الاحتياطية. سيتم إعادة تشغيل البرنامج تلقائياً.
                            </span>
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button 
                            type="button" 
                            variant="destructive"
                            onClick={handleRestore}
                            disabled={restoreMutation.isPending}
                            className="w-full bg-amber-600 hover:bg-amber-700 text-white"
                        >
                            {restoreMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
                            استعادة نسخة سابقة
                        </Button>
                    </CardFooter>
                </Card>
            </div>
          </TabsContent>

        </Tabs>

        {/* Action Bar */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t z-10 flex justify-end gap-4 container max-w-5xl">
             <Button 
                type="button" 
                variant="ghost" 
                onClick={() => form.reset(settings)}
                disabled={!form.formState.isDirty}
             >
                إلغاء التغييرات
             </Button>
             <Button 
                type="submit" 
                disabled={!form.formState.isDirty || updateMutation.isPending}
                className="gap-2 min-w-[150px]"
             >
                {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                حفظ الإعدادات
             </Button>
        </div>
        
        {/* Spacer for bottom bar */}
        <div className="h-20" />
      </form>
    </div>
  );
};

export default SettingsPage;
