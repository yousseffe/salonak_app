import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: {
    getPath: () => process.env.SALONAK_ATTENDANCE_TEST_DATA_DIR,
  },
}));

let context;
let models;
let attendanceService;
let FingerprintService;

const at = (hour, minute = 0, second = 0) => new Date(2026, 7, 10, hour, minute, second, 0);

beforeAll(async () => {
  const { createAttendanceTestContext } = await import('./helpers/attendanceTestDb.js');
  context = await createAttendanceTestContext();
  models = context.models;
  attendanceService = context.attendanceService;
  FingerprintService = (await import('../electron/fingerprint/fingerprintService.js')).FingerprintService;
});

beforeEach(async () => {
  await context.reset();
});

afterAll(async () => {
  if (context) await context.close();
});

async function employee() {
  const { createTestEmployee } = await import('./helpers/attendanceTestDb.js');
  return createTestEmployee(models.Employee);
}

function serviceWithLogs(logs, options = {}) {
  const now = options.now || at(22);
  class FakeClient {
    async connect() {}
    async disconnect() {}
    async getIdentity() {
      return {
        serialNumber: 'TEST-SERIAL',
        deviceName: 'K40 Pro/ID',
        firmware: 'test-firmware',
        platform: 'test-platform',
        transport: 'tcp',
      };
    }
    async getDeviceTime() { return options.deviceTime || now; }
    async getInfo() { return { userCounts: 1, logCounts: logs.length }; }
    async getUsers() { return [{ uid: 1, deviceUserId: '1', name: 'Device User', role: 0 }]; }
    async getAttendanceLogs() { return logs; }
  }

  return new FingerprintService({
    clientFactory: () => new FakeClient(),
    attendanceService,
    models,
    now: () => new Date(now),
  });
}

async function configure(service) {
  const result = await service.configureDevice({
    name: 'Test K40',
    ipAddress: '192.168.1.7',
    port: 4370,
    enabled: false,
    pollIntervalSeconds: 15,
    duplicateWindowSeconds: 60,
    startFromNow: true,
  });
  await result.device;
  const device = await models.FingerprintDevice.findByPk(result.device.id);
  await device.update({ enabled: true, syncFrom: at(10) });
  return device;
}

describe('FingerprintService real SQLite integration', () => {
  it('persists configuration only after a successful identity probe', async () => {
    const service = serviceWithLogs([]);

    const result = await service.configureDevice({
      ipAddress: '192.168.1.7',
      port: 4370,
      enabled: false,
      pollIntervalSeconds: 15,
      duplicateWindowSeconds: 60,
    });

    expect(result.device).toMatchObject({
      serialNumber: 'TEST-SERIAL',
      deviceName: 'K40 Pro/ID',
      status: 'disabled',
    });
    expect(await models.FingerprintDevice.count()).toBe(1);
  });

  it('stores an unmapped raw event without changing attendance', async () => {
    const service = serviceWithLogs([{ deviceUserId: '1', timestamp: at(11) }]);
    await configure(service);

    const result = await service.syncNow();
    const rawEvent = await models.FingerprintEvent.findOne();

    expect(result).toMatchObject({ created: 1, unmapped: 1, processed: 0 });
    expect(rawEvent.status).toBe('unmapped');
    expect(await models.Attendance.count()).toBe(0);
  });

  it('maps and processes a punch exactly once across repeated syncs', async () => {
    const staff = await employee();
    const service = serviceWithLogs([{ deviceUserId: '1', timestamp: at(11) }]);
    await configure(service);
    await service.saveMappings([{ deviceUserId: '1', employeeId: staff.id }]);

    const first = await service.syncNow();
    const second = await service.syncNow();
    const rawEvent = await models.FingerprintEvent.findOne();
    const attendance = await models.Attendance.findOne();

    expect(first).toMatchObject({ created: 1, processed: 1 });
    expect(second).toMatchObject({ created: 0, processed: 0 });
    expect(rawEvent).toMatchObject({ status: 'processed', action: 'check_in' });
    expect(new Date(attendance.checkInTime).getTime()).toBe(at(11).getTime());
    expect(attendance.checkInSource).toBe('fingerprint');
    expect(attendance.checkInSourceEventId).toBe(rawEvent.id);
    expect(await models.FingerprintEvent.count()).toBe(1);
    expect(await models.Attendance.count()).toBe(1);
  });

  it('processes two chronological punches as check-in and check-out', async () => {
    const staff = await employee();
    const service = serviceWithLogs([
      { deviceUserId: '1', timestamp: at(11) },
      { deviceUserId: '1', timestamp: at(21, 30) },
    ]);
    await configure(service);
    await service.saveMappings([{ deviceUserId: '1', employeeId: staff.id }]);

    const result = await service.syncNow();
    const events = await models.FingerprintEvent.findAll({ order: [['deviceTimestamp', 'ASC']] });
    const attendance = await models.Attendance.findOne();

    expect(result.processed).toBe(2);
    expect(events.map((event) => event.action)).toEqual(['check_in', 'check_out']);
    expect(new Date(attendance.checkOutTime).getTime()).toBe(at(21, 30).getTime());
    expect(attendance.checkOutSource).toBe('fingerprint');
  });

  it('retains a rapid second touch but never turns it into a false checkout', async () => {
    const staff = await employee();
    const service = serviceWithLogs([
      { deviceUserId: '1', timestamp: at(11) },
      { deviceUserId: '1', timestamp: at(11, 0, 10) },
    ]);
    await configure(service);
    await service.saveMappings([{ deviceUserId: '1', employeeId: staff.id }]);

    const result = await service.syncNow();
    const events = await models.FingerprintEvent.findAll({ order: [['deviceTimestamp', 'ASC']] });
    const attendance = await models.Attendance.findOne();

    expect(result).toMatchObject({ processed: 1, ignored: 1 });
    expect(events[1]).toMatchObject({ status: 'ignored', errorCode: 'RAPID_DUPLICATE' });
    expect(attendance.checkOutTime).toBeNull();
  });

  it('blocks attendance processing when the device clock drift is unsafe', async () => {
    const service = serviceWithLogs(
      [{ deviceUserId: '1', timestamp: at(11) }],
      { deviceTime: at(20) },
    );
    const device = await configure(service);

    await expect(service.syncNow()).rejects.toThrow(/مختلف/);
    await device.reload();
    expect(device.status).toBe('clock_error');
    expect(await models.FingerprintEvent.count()).toBe(0);
  });
});
