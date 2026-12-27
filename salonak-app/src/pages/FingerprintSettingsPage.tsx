import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Fingerprint,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import {
  employeeApi,
  fingerprintApi,
  type FingerprintConfigInput,
  type FingerprintProbeResult,
} from '@/lib/ipc-api';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const statusLabels: Record<string, string> = {
  not_configured: 'غير مُعد',
  disabled: 'متوقف',
  ready: 'جاهز',
  online: 'متصل',
  offline: 'غير متصل',
  clock_error: 'خطأ في الساعة',
};

const eventStatusLabels: Record<string, string> = {
  processed: 'تم التنفيذ',
  unmapped: 'غير مربوط',
  failed: 'فشل',
  ignored: 'تم التجاهل',
  pending: 'قيد الانتظار',
  processing: 'قيد التنفيذ',
};

export default function FingerprintSettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [probe, setProbe] = useState<FingerprintProbeResult | null>(null);
  const [mappingValues, setMappingValues] = useState<Record<string, string>>({});
  const [config, setConfig] = useState<FingerprintConfigInput>({
    name: 'K40 Pro',
    ipAddress: '192.168.1.7',
    port: 4370,
    enabled: true,
    pollIntervalSeconds: 15,
    duplicateWindowSeconds: 60,
  });

  const isAdmin = user?.role === 'admin';
  const statusQuery = useQuery({
    queryKey: ['fingerprint-status'],
    queryFn: fingerprintApi.getStatus,
    enabled: isAdmin,
    refetchInterval: 5000,
  });
  const employeesQuery = useQuery({
    queryKey: ['employees'],
    queryFn: employeeApi.getAll,
    enabled: isAdmin,
  });
  const usersQuery = useQuery({
    queryKey: ['fingerprint-device-users'],
    queryFn: fingerprintApi.getDeviceUsers,
    enabled: isAdmin && Boolean(statusQuery.data?.device),
  });

  useEffect(() => {
    const device = statusQuery.data?.device;
    if (!device) return;
    setConfig({
      name: device.name,
      ipAddress: device.ipAddress,
      port: device.port,
      enabled: device.enabled,
      pollIntervalSeconds: device.pollIntervalSeconds,
      duplicateWindowSeconds: device.duplicateWindowSeconds,
    });
  }, [statusQuery.data?.device]);

  useEffect(() => {
    const values: Record<string, string> = {};
    for (const mapping of statusQuery.data?.mappings || []) {
      values[mapping.deviceUserId] = mapping.employeeId;
    }
    setMappingValues(values);
  }, [statusQuery.data?.mappings]);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['fingerprint-status'] }),
      queryClient.invalidateQueries({ queryKey: ['fingerprint-device-users'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance'] }),
    ]);
  };

  const testMutation = useMutation({
    mutationFn: () => fingerprintApi.testConnection(config),
    onSuccess: (result) => {
      setProbe(result);
      toast.success('تم الاتصال بنجاح. احفظ الإعدادات لإظهار مستخدمي الجهاز وربطهم بالموظفين.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const configureMutation = useMutation({
    mutationFn: () => fingerprintApi.configure({
      ...config,
      startFromNow: !statusQuery.data?.device,
    }),
    onSuccess: async (result) => {
      setProbe(result.probe);
      await invalidate();
      toast.success('تم حفظ إعدادات جهاز البصمة');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const mappingsMutation = useMutation({
    mutationFn: () => fingerprintApi.saveMappings(
      Object.entries(mappingValues)
        .filter(([, employeeId]) => employeeId)
        .map(([deviceUserId, employeeId]) => ({ deviceUserId, employeeId })),
    ),
    onSuccess: async () => {
      await invalidate();
      toast.success('تم حفظ ربط الموظفين');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const clockMutation = useMutation({
    mutationFn: fingerprintApi.syncClock,
    onSuccess: async () => {
      setProbe(null);
      await invalidate();
      toast.success('تم ضبط ساعة الجهاز على وقت الكمبيوتر');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const syncMutation = useMutation({
    mutationFn: fingerprintApi.syncNow,
    onSuccess: async (result) => {
      await invalidate();
      toast.success(`تمت المزامنة: ${result.processed} حركة منفذة`);
    },
    onError: async (error: Error) => {
      await invalidate();
      toast.error(error.message);
    },
  });

  const clockDrift = probe?.driftSeconds ?? statusQuery.data?.device?.lastClockDriftSeconds ?? 0;
  const clockHealthy = Math.abs(clockDrift) <= 300;
  const activeEmployees = useMemo(
    () => (employeesQuery.data || []).filter((employee) => employee.isActive),
    [employeesQuery.data],
  );

  if (!isAdmin) {
    return (
      <div className="container max-w-3xl py-10" dir="rtl">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>غير مصرح</AlertTitle>
          <AlertDescription>إعداد جهاز البصمة وربط الموظفين متاح للمدير فقط.</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container max-w-6xl py-8 space-y-6" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black flex items-center gap-3">
            <Fingerprint className="w-8 h-8 text-primary" />
            ربط جهاز البصمة
          </h1>
          <p className="text-muted-foreground mt-2">
            إعداد K40 Pro، ربط مستخدمي الجهاز بالموظفين، ومتابعة المزامنة.
          </p>
        </div>
        <Badge variant={statusQuery.data?.device?.status === 'online' ? 'default' : 'secondary'} className="w-fit text-sm px-4 py-2">
          {statusLabels[statusQuery.data?.device?.status || 'not_configured']}
        </Badge>
      </div>

      {!clockHealthy && (
        <Alert variant="destructive">
          <Clock3 className="h-4 w-4" />
          <AlertTitle>ساعة الجهاز غير مضبوطة</AlertTitle>
          <AlertDescription>
            الفرق الحالي حوالي {Math.round(Math.abs(clockDrift) / 60)} دقيقة. المزامنة متوقفة لحماية حسابات الحضور والخصومات.
            {statusQuery.data?.device ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 block"
                onClick={() => clockMutation.mutate()}
                disabled={clockMutation.isPending}
              >
                {clockMutation.isPending ? 'جاري الضبط...' : 'ضبط ساعة الجهاز على وقت الكمبيوتر'}
              </Button>
            ) : ' اضبط التاريخ والوقت من شاشة K40.'}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Wifi className="w-5 h-5" /> إعداد الاتصال</CardTitle>
          <CardDescription>قيمة Comm Key لهذا الجهاز هي 0 ولا يتم تخزين أي سر في قاعدة البيانات.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid md:grid-cols-5 gap-4">
            <div className="space-y-2">
              <Label>اسم الجهاز</Label>
              <Input value={config.name} onChange={(event) => setConfig({ ...config, name: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>IP Address</Label>
              <Input dir="ltr" value={config.ipAddress} onChange={(event) => setConfig({ ...config, ipAddress: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Port</Label>
              <Input dir="ltr" type="number" value={config.port} onChange={(event) => setConfig({ ...config, port: Number(event.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label>المزامنة كل (ثانية)</Label>
              <Input type="number" min={5} max={3600} value={config.pollIntervalSeconds} onChange={(event) => setConfig({ ...config, pollIntervalSeconds: Number(event.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label>منع التكرار (ثانية)</Label>
              <Input type="number" min={30} max={300} value={config.duplicateWindowSeconds} onChange={(event) => setConfig({ ...config, duplicateWindowSeconds: Number(event.target.value) })} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Switch checked={config.enabled} onCheckedChange={(enabled) => setConfig({ ...config, enabled })} />
            <Label>تشغيل المزامنة التلقائية</Label>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => testMutation.mutate()} disabled={testMutation.isPending}>
              {testMutation.isPending ? <Loader2 className="w-4 h-4 ml-2 animate-spin" /> : <Wifi className="w-4 h-4 ml-2" />}
              اختبار الاتصال
            </Button>
            <Button onClick={() => configureMutation.mutate()} disabled={configureMutation.isPending}>
              {configureMutation.isPending ? <Loader2 className="w-4 h-4 ml-2 animate-spin" /> : <Save className="w-4 h-4 ml-2" />}
              حفظ الإعدادات
            </Button>
            <Button
              variant="secondary"
              onClick={() => syncMutation.mutate()}
              disabled={!statusQuery.data?.device?.enabled || !clockHealthy || syncMutation.isPending}
            >
              <RefreshCw className={`w-4 h-4 ml-2 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
              مزامنة الآن
            </Button>
          </div>
          {(probe || statusQuery.data?.device) && (
            <div className="space-y-3">
              <div className="grid md:grid-cols-4 gap-3 rounded-xl bg-muted/40 p-4 text-sm">
                <div><span className="text-muted-foreground">الموديل:</span> {probe?.deviceName || statusQuery.data?.device?.deviceName}</div>
                <div><span className="text-muted-foreground">Firmware:</span> {probe?.firmware || statusQuery.data?.device?.firmware}</div>
                <div><span className="text-muted-foreground">المستخدمون:</span> {probe?.userCount ?? '—'}</div>
                <div><span className="text-muted-foreground">السجلات:</span> {probe?.logCount ?? '—'}</div>
              </div>
              {probe && !statusQuery.data?.device && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>الاتصال ناجح — الجهاز لم يُحفظ بعد</AlertTitle>
                  <AlertDescription>
                    اضغط «حفظ الإعدادات»؛ بعدها سيحمّل البرنامج مستخدمي جهاز البصمة ويعرضهم في جدول الربط بالأسفل.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Link2 className="w-5 h-5" /> ربط الموظفين</CardTitle>
          <CardDescription>كل User ID على الجهاز يجب ربطه بموظف واحد داخل البرنامج.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!statusQuery.data?.device ? (
            <div className="rounded-xl border border-dashed p-6 text-center space-y-3">
              <p className="font-semibold">اختبار الاتصال وحده لا يحفظ الجهاز.</p>
              <p className="text-sm text-muted-foreground">
                احفظ إعدادات الجهاز أولًا ليتم تحميل مستخدمي K40 وإظهار الموظفين المتاحين للربط.
              </p>
              <Button
                onClick={() => configureMutation.mutate()}
                disabled={!probe || configureMutation.isPending}
              >
                {configureMutation.isPending
                  ? <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  : <Save className="w-4 h-4 ml-2" />}
                حفظ الجهاز وإظهار المستخدمين
              </Button>
            </div>
          ) : usersQuery.isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin mx-auto" />
            ) : usersQuery.isError ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>تعذر تحميل مستخدمي جهاز البصمة</AlertTitle>
                <AlertDescription className="space-y-3">
                  <span className="block">{usersQuery.error instanceof Error ? usersQuery.error.message : 'حاول تحميل المستخدمين مرة أخرى.'}</span>
                  <Button variant="outline" size="sm" onClick={() => usersQuery.refetch()}>
                    <RefreshCw className="w-4 h-4 ml-2" /> إعادة المحاولة
                  </Button>
                </AlertDescription>
              </Alert>
            ) : !usersQuery.data?.length ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>لا يوجد مستخدمون مسجلون على الجهاز</AlertTitle>
                <AlertDescription>
                  سجّل الموظفين وبصماتهم على K40 أولًا، ثم أعد تحميل الصفحة أو اضغط إعادة المحاولة.
                </AlertDescription>
              </Alert>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">User ID</TableHead>
                    <TableHead className="text-right">اسم الجهاز</TableHead>
                    <TableHead className="text-right">موظف البرنامج</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(usersQuery.data || []).map((deviceUser) => (
                    <TableRow key={deviceUser.deviceUserId}>
                      <TableCell className="font-mono">{deviceUser.deviceUserId}</TableCell>
                      <TableCell>{deviceUser.name || 'بدون اسم'}</TableCell>
                      <TableCell>
                        <select
                          className="w-full h-10 rounded-md border border-input bg-background px-3"
                          value={mappingValues[deviceUser.deviceUserId] || ''}
                          onChange={(event) => setMappingValues({
                            ...mappingValues,
                            [deviceUser.deviceUserId]: event.target.value,
                          })}
                        >
                          <option value="">غير مربوط</option>
                          {activeEmployees.map((employee) => (
                            <option key={employee.id} value={employee.id}>{employee.name}</option>
                          ))}
                        </select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {statusQuery.data?.device && (
              <Button
                onClick={() => mappingsMutation.mutate()}
                disabled={mappingsMutation.isPending || !usersQuery.data?.length || !activeEmployees.length}
              >
              <Save className="w-4 h-4 ml-2" /> حفظ ربط الموظفين
              </Button>
            )}
            {statusQuery.data?.device && !employeesQuery.isLoading && !activeEmployees.length && (
              <p className="text-sm text-destructive">لا يوجد موظفون مفعّلون داخل البرنامج. أضف أو فعّل موظفًا أولًا.</p>
            )}
        </CardContent>
      </Card>

      {statusQuery.data?.device && (
        <Card>
          <CardHeader>
            <CardTitle>آخر حركات الجهاز</CardTitle>
            <CardDescription>
              منفذة: {statusQuery.data.counts.processed} • غير مربوطة: {statusQuery.data.counts.unmapped} • فشل: {statusQuery.data.counts.failed}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!statusQuery.data.recentEvents.length ? (
              <div className="text-center text-muted-foreground py-8">لا توجد حركات بعد وقت تفعيل الربط.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">الوقت</TableHead>
                    <TableHead className="text-right">User ID</TableHead>
                    <TableHead className="text-right">الحركة</TableHead>
                    <TableHead className="text-right">الحالة</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statusQuery.data.recentEvents.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell>{new Date(event.deviceTimestamp).toLocaleString('ar-EG')}</TableCell>
                      <TableCell className="font-mono">{event.deviceUserId}</TableCell>
                      <TableCell>{event.action === 'check_in' ? 'حضور' : event.action === 'check_out' ? 'انصراف' : '—'}</TableCell>
                      <TableCell>
                        <Badge variant={event.status === 'processed' ? 'default' : event.status === 'failed' ? 'destructive' : 'secondary'}>
                          {event.status === 'processed' && <CheckCircle2 className="w-3 h-3 ml-1" />}
                          {eventStatusLabels[event.status] || event.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
