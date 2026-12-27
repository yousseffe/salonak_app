import crypto from 'node:crypto';
import { Op } from 'sequelize';
import attendanceService from '../services/attendanceService.js';
import K40Client, { validateK40Config } from './client/k40Client.js';
import { toFingerprintError } from './fingerprintErrors.js';

let modelPromise = null;

async function loadModels() {
  if (!modelPromise) {
    modelPromise = Promise.all([
      import('../models/FingerprintDevice.js'),
      import('../models/FingerprintEmployeeMapping.js'),
      import('../models/FingerprintEvent.js'),
      import('../models/Employee.js'),
    ]).then(([device, mapping, event, employee]) => ({
      FingerprintDevice: device.FingerprintDevice,
      FingerprintEmployeeMapping: mapping.FingerprintEmployeeMapping,
      FingerprintEvent: event.FingerprintEvent,
      Employee: employee.Employee,
    }));
  }
  return modelPromise;
}

function eventKey(serialNumber, deviceUserId, timestamp) {
  return crypto.createHash('sha256')
    .update(`${serialNumber}\0${deviceUserId}\0${timestamp.toISOString()}`)
    .digest('hex');
}

function safeMessage(error) {
  return String(error?.message || error || 'Unknown fingerprint error').slice(0, 1000);
}

function sanitizeDevice(device) {
  return device ? device.get({ plain: true }) : null;
}

export class FingerprintService {
  constructor(options = {}) {
    this.clientFactory = options.clientFactory || ((config) => new K40Client(config));
    this.attendance = options.attendanceService || attendanceService;
    this.models = options.models || null;
    this.now = options.now || (() => new Date());
    this.syncPromise = null;
    this.timer = null;
  }

  async getModels() {
    return this.models || loadModels();
  }

  normalizeConfig(input) {
    const network = validateK40Config(input);
    const pollIntervalSeconds = Number(input?.pollIntervalSeconds ?? 15);
    const duplicateWindowSeconds = Number(input?.duplicateWindowSeconds ?? 60);
    if (!Number.isInteger(pollIntervalSeconds)
      || pollIntervalSeconds < 5
      || pollIntervalSeconds > 3600) {
      throw new Error('فترة المزامنة يجب أن تكون بين 5 و3600 ثانية');
    }
    if (!Number.isInteger(duplicateWindowSeconds)
      || duplicateWindowSeconds < 30
      || duplicateWindowSeconds > 300) {
      throw new Error('نافذة منع البصمة المتكررة يجب أن تكون بين 30 و300 ثانية');
    }
    return {
      ...network,
      name: String(input?.name || 'K40 Pro').trim().slice(0, 100) || 'K40 Pro',
      enabled: Boolean(input?.enabled),
      pollIntervalSeconds,
      duplicateWindowSeconds,
    };
  }

  async withClient(config, operation) {
    const client = this.clientFactory(config);
    try {
      await client.connect();
      return await operation(client);
    } catch (error) {
      throw toFingerprintError(error);
    } finally {
      await client.disconnect().catch((error) => {
        console.warn('[Fingerprint] Disconnect failed:', safeMessage(error));
      });
    }
  }

  async testConnection(input) {
    const config = this.normalizeConfig(input);
    return this.withClient(config, async (client) => {
      const identity = await client.getIdentity();
      const deviceTime = await client.getDeviceTime();
      const info = await client.getInfo();
      const driftSeconds = Math.round((deviceTime.getTime() - this.now().getTime()) / 1000);
      return {
        ...identity,
        deviceTime: deviceTime.toISOString(),
        driftSeconds,
        clockHealthy: Math.abs(driftSeconds) <= 300,
        userCount: Number(info?.userCounts || 0),
        logCount: Number(info?.logCounts || 0),
      };
    });
  }

  /** Set the device clock to this computer's time, then confirm it took. */
  async syncDeviceClock() {
    const device = await this.getConfiguredDevice();
    if (!device) throw new Error('احفظ إعدادات جهاز البصمة أولاً');
    if (this.syncPromise) await this.syncPromise.catch(() => {});

    const driftSeconds = await this.withClient(device, async (client) => {
      const identity = await client.getIdentity();
      if (device.serialNumber && identity.serialNumber !== device.serialNumber) {
        throw new Error('السيريال المتصل لا يطابق الجهاز المحفوظ');
      }
      await client.setDeviceTime(this.now());
      const deviceTime = await client.getDeviceTime();
      return Math.round((deviceTime.getTime() - this.now().getTime()) / 1000);
    });

    if (Math.abs(driftSeconds) > 300) {
      throw new Error('الجهاز ما قبلش الوقت الجديد. اضبطه من شاشة الجهاز.');
    }
    await device.update({
      lastClockDriftSeconds: driftSeconds,
      lastConnectedAt: this.now(),
      status: device.enabled ? 'ready' : 'disabled',
      lastError: null,
    });
    return { driftSeconds };
  }

  async configureDevice(input) {
    const models = await this.getModels();
    const config = this.normalizeConfig(input);
    const probe = await this.testConnection(config);
    let device = await models.FingerprintDevice.findOne({ order: [['createdAt', 'ASC']] });

    if (device?.serialNumber
      && device.serialNumber !== probe.serialNumber
      && !input?.replaceDevice) {
      throw new Error('السيريال مختلف عن الجهاز المحفوظ. استخدم استبدال الجهاز بشكل صريح.');
    }

    const values = {
      name: config.name,
      ipAddress: config.ipAddress,
      port: config.port,
      enabled: config.enabled,
      pollIntervalSeconds: config.pollIntervalSeconds,
      duplicateWindowSeconds: config.duplicateWindowSeconds,
      serialNumber: probe.serialNumber,
      deviceName: probe.deviceName,
      firmware: probe.firmware,
      lastConnectedAt: this.now(),
      lastClockDriftSeconds: probe.driftSeconds,
      status: probe.clockHealthy ? (config.enabled ? 'ready' : 'disabled') : 'clock_error',
      lastError: probe.clockHealthy ? null : 'وقت جهاز البصمة غير متزامن مع الكمبيوتر',
    };

    if (device) {
      if (input?.startFromNow || !device.syncFrom) values.syncFrom = this.now();
      await device.update(values);
    } else {
      device = await models.FingerprintDevice.create({ ...values, syncFrom: this.now() });
    }

    await this.schedule(device);
    return { device: sanitizeDevice(device), probe };
  }

  async getConfiguredDevice() {
    const { FingerprintDevice } = await this.getModels();
    return FingerprintDevice.findOne({ order: [['createdAt', 'ASC']] });
  }

  async getDeviceUsers() {
    const device = await this.getConfiguredDevice();
    if (!device) throw new Error('احفظ إعدادات جهاز البصمة أولاً');
    return this.withClient(device, (client) => client.getUsers());
  }

  async getMappings() {
    const models = await this.getModels();
    const device = await this.getConfiguredDevice();
    if (!device) return [];

    const mappings = await models.FingerprintEmployeeMapping.findAll({
      where: { deviceId: device.id, isActive: true },
      order: [['deviceUserId', 'ASC']],
    });
    const employeeIds = mappings.map((mapping) => mapping.employeeId);
    const employees = employeeIds.length
      ? await models.Employee.findAll({ where: { id: { [Op.in]: employeeIds } } })
      : [];
    const employeesById = new Map(employees.map((employee) => [employee.id, employee]));

    return mappings.map((mapping) => ({
      ...mapping.get({ plain: true }),
      employeeName: employeesById.get(mapping.employeeId)?.name || null,
    }));
  }

  async saveMappings(inputMappings) {
    const models = await this.getModels();
    const device = await this.getConfiguredDevice();
    if (!device) throw new Error('احفظ إعدادات جهاز البصمة أولاً');
    if (!Array.isArray(inputMappings) || inputMappings.length > 500) {
      throw new Error('بيانات ربط الموظفين غير صالحة');
    }

    const normalized = inputMappings
      .filter((item) => item?.employeeId && item?.deviceUserId !== undefined)
      .map((item) => ({
        deviceId: device.id,
        deviceUserId: String(item.deviceUserId).trim(),
        employeeId: String(item.employeeId).trim(),
        isActive: true,
      }));
    const userIds = new Set(normalized.map((item) => item.deviceUserId));
    const employeeIds = new Set(normalized.map((item) => item.employeeId));
    if (userIds.size !== normalized.length || employeeIds.size !== normalized.length) {
      throw new Error('لا يمكن ربط نفس مستخدم الجهاز أو الموظف أكثر من مرة');
    }

    const employeeCount = normalized.length
      ? await models.Employee.count({ where: { id: { [Op.in]: [...employeeIds] } } })
      : 0;
    if (employeeCount !== normalized.length) throw new Error('أحد الموظفين المحددين غير موجود');

    const sequelize = models.FingerprintEmployeeMapping.sequelize;
    await sequelize.transaction(async (transaction) => {
      await models.FingerprintEmployeeMapping.destroy({
        where: { deviceId: device.id },
        transaction,
      });
      if (normalized.length) {
        await models.FingerprintEmployeeMapping.bulkCreate(normalized, { transaction });
      }
    });

    return this.getMappings();
  }

  async getStatus() {
    const models = await this.getModels();
    const device = await this.getConfiguredDevice();
    if (!device) {
      return {
        device: null,
        counts: { processed: 0, unmapped: 0, failed: 0, ignored: 0 },
        mappings: [],
        recentEvents: [],
        syncing: Boolean(this.syncPromise),
      };
    }

    const statuses = ['processed', 'unmapped', 'failed', 'ignored'];
    const statusCounts = await Promise.all(statuses.map(async (status) => [
      status,
      await models.FingerprintEvent.count({ where: { deviceId: device.id, status } }),
    ]));
    const recentEvents = await models.FingerprintEvent.findAll({
      where: { deviceId: device.id },
      order: [['deviceTimestamp', 'DESC']],
      limit: 30,
    });

    return {
      device: sanitizeDevice(device),
      counts: Object.fromEntries(statusCounts),
      mappings: await this.getMappings(),
      recentEvents: recentEvents.map((event) => event.get({ plain: true })),
      syncing: Boolean(this.syncPromise),
    };
  }

  async syncNow() {
    if (this.syncPromise) return this.syncPromise;
    this.syncPromise = this.performSync().finally(() => {
      this.syncPromise = null;
    });
    return this.syncPromise;
  }

  async performSync() {
    const models = await this.getModels();
    const device = await this.getConfiguredDevice();
    if (!device) throw new Error('جهاز البصمة غير مُعد');
    if (!device.enabled) throw new Error('فعّل جهاز البصمة من الإعدادات أولاً');

    try {
      const result = await this.withClient(device, async (client) => {
        const identity = await client.getIdentity();
        if (device.serialNumber && identity.serialNumber !== device.serialNumber) {
          const error = new Error('السيريال المتصل لا يطابق الجهاز المحفوظ');
          error.code = 'DEVICE_IDENTITY_MISMATCH';
          throw error;
        }

        const deviceTime = await client.getDeviceTime();
        const driftSeconds = Math.round((deviceTime.getTime() - this.now().getTime()) / 1000);
        await device.update({
          lastConnectedAt: this.now(),
          lastClockDriftSeconds: driftSeconds,
        });
        if (Math.abs(driftSeconds) > 300) {
          const error = new Error(`وقت جهاز البصمة مختلف بمقدار ${driftSeconds} ثانية`);
          error.code = 'DEVICE_CLOCK_DRIFT';
          throw error;
        }

        const logs = (await client.getAttendanceLogs())
          .filter((log) => !device.syncFrom || log.timestamp >= new Date(device.syncFrom))
          .sort((left, right) => left.timestamp - right.timestamp);
        const summary = { downloaded: logs.length, created: 0, processed: 0, unmapped: 0, ignored: 0, failed: 0 };

        // The device returns its whole log every time; look up finished events once.
        const finished = new Set((await models.FingerprintEvent.findAll({
          where: { deviceId: device.id, status: { [Op.in]: ['processed', 'ignored'] } },
          attributes: ['eventKey'],
          raw: true,
        })).map((event) => event.eventKey));

        for (const log of logs) {
          const key = eventKey(identity.serialNumber, log.deviceUserId, log.timestamp);
          if (finished.has(key)) continue;
          const [rawEvent, created] = await models.FingerprintEvent.findOrCreate({
            where: { eventKey: key },
            defaults: {
              deviceId: device.id,
              eventKey: key,
              deviceSerialNumber: identity.serialNumber,
              deviceUserId: log.deviceUserId,
              deviceTimestamp: log.timestamp,
              status: 'pending',
            },
          });
          if (created) summary.created += 1;
          if (['processed', 'ignored'].includes(rawEvent.status)) continue;

          const duplicateSince = new Date(
            log.timestamp.getTime() - Number(device.duplicateWindowSeconds || 60) * 1000,
          );
          const rapidDuplicate = await models.FingerprintEvent.findOne({
            where: {
              id: { [Op.ne]: rawEvent.id },
              deviceId: device.id,
              deviceUserId: log.deviceUserId,
              status: 'processed',
              deviceTimestamp: {
                [Op.gte]: duplicateSince,
                [Op.lt]: log.timestamp,
              },
            },
            order: [['deviceTimestamp', 'DESC']],
          });
          if (rapidDuplicate) {
            await rawEvent.update({
              status: 'ignored',
              action: 'ignored',
              errorCode: 'RAPID_DUPLICATE',
              processedAt: this.now(),
            });
            summary.ignored += 1;
            continue;
          }

          const mapping = await models.FingerprintEmployeeMapping.findOne({
            where: {
              deviceId: device.id,
              deviceUserId: log.deviceUserId,
              isActive: true,
            },
          });
          if (!mapping) {
            await rawEvent.update({ status: 'unmapped', errorCode: 'UNMAPPED_USER' });
            summary.unmapped += 1;
            continue;
          }

          try {
            await rawEvent.update({
              status: 'processing',
              employeeId: mapping.employeeId,
              processingAttempts: Number(rawEvent.processingAttempts || 0) + 1,
              errorCode: null,
              errorMessage: null,
            });
            const attendanceResult = await this.attendance.processAttendanceEvent(
              mapping.employeeId,
              log.timestamp,
              { source: 'fingerprint', sourceEventId: rawEvent.id },
            );
            const ignored = attendanceResult.action === 'ignored';
            await rawEvent.update({
              status: ignored ? 'ignored' : 'processed',
              action: attendanceResult.action,
              attendanceId: attendanceResult.attendance?.id || null,
              processedAt: this.now(),
              errorCode: ignored ? attendanceResult.reason : null,
            });
            summary[ignored ? 'ignored' : 'processed'] += 1;
          } catch (error) {
            await rawEvent.update({
              status: 'failed',
              errorCode: error?.code || 'ATTENDANCE_PROCESSING_FAILED',
              errorMessage: safeMessage(error),
            });
            summary.failed += 1;
          }
        }

        return summary;
      });

      await device.update({ status: 'online', lastSyncAt: this.now(), lastError: null });
      return result;
    } catch (error) {
      await device.update({
        status: error?.code === 'DEVICE_CLOCK_DRIFT' ? 'clock_error' : 'offline',
        lastError: safeMessage(error),
      });
      throw error;
    }
  }

  async schedule(device = null) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const configured = device || await this.getConfiguredDevice();
    if (!configured?.enabled) return;

    const intervalMs = Math.max(5, Number(configured.pollIntervalSeconds || 15)) * 1000;
    this.timer = setInterval(() => {
      this.syncNow().catch((error) => {
        console.warn('[Fingerprint] Background sync failed:', safeMessage(error));
      });
    }, intervalMs);
  }

  async start() {
    await this.schedule();
  }

  async stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.syncPromise) await this.syncPromise.catch(() => {});
  }
}

export const fingerprintService = new FingerprintService();
export default fingerprintService;
