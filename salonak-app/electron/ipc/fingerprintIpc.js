import { ipcMain } from 'electron';
import fingerprintService from '../fingerprint/fingerprintService.js';
import { User } from '../models/User.js';
import { auditLogService } from '../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from './utils/auditMeta.js';

async function requireAdmin(args) {
  const auditMeta = getAuditMeta(args);
  if (!auditMeta.actorId) throw new Error('يجب تسجيل الدخول كمدير');
  const user = await User.findByPk(auditMeta.actorId, { attributes: ['id', 'role'] });
  if (!user || user.role !== 'admin') throw new Error('هذه العملية متاحة للمدير فقط');
  return auditMeta;
}

export function registerFingerprintIpc() {
  ipcMain.handle('fingerprint:getStatus', async (event, ...args) => {
    await requireAdmin(args);
    return fingerprintService.getStatus();
  });

  ipcMain.handle('fingerprint:testConnection', async (event, ...args) => {
    await requireAdmin(args);
    const [config] = withoutAuditMeta(args);
    return fingerprintService.testConnection(config);
  });

  ipcMain.handle('fingerprint:configure', async (event, ...args) => {
    const auditMeta = await requireAdmin(args);
    const [config] = withoutAuditMeta(args);
    const result = await fingerprintService.configureDevice(config);
    await auditLogService.log({
      action: 'fingerprint.configure',
      entityType: 'fingerprint_device',
      entityId: result.device?.id,
      summary: `Configured fingerprint device ${result.device?.ipAddress}:${result.device?.port}`,
      afterData: result.device,
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('fingerprint:syncClock', async (event, ...args) => {
    const auditMeta = await requireAdmin(args);
    const result = await fingerprintService.syncDeviceClock();
    await auditLogService.log({
      action: 'fingerprint.syncClock',
      entityType: 'fingerprint_device',
      summary: 'Set fingerprint device clock from this computer',
      afterData: result,
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('fingerprint:getDeviceUsers', async (event, ...args) => {
    await requireAdmin(args);
    return fingerprintService.getDeviceUsers();
  });

  ipcMain.handle('fingerprint:saveMappings', async (event, ...args) => {
    const auditMeta = await requireAdmin(args);
    const [mappings] = withoutAuditMeta(args);
    const result = await fingerprintService.saveMappings(mappings);
    await auditLogService.log({
      action: 'fingerprint.saveMappings',
      entityType: 'fingerprint_mapping',
      summary: `Saved ${result.length} fingerprint employee mappings`,
      afterData: result.map((mapping) => ({
        deviceUserId: mapping.deviceUserId,
        employeeId: mapping.employeeId,
      })),
      auditMeta,
    });
    return result;
  });

  ipcMain.handle('fingerprint:syncNow', async (event, ...args) => {
    await requireAdmin(args);
    return fingerprintService.syncNow();
  });
}

export default registerFingerprintIpc;
