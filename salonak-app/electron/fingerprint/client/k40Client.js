import net from 'node:net';
import ZKAttendanceClient from 'zk-attendance-sdk';
import { installTcpAuth } from './zkTcpAuth.js';
import {
  isTransientFingerprintError,
  toFingerprintError,
} from '../fingerprintErrors.js';

const PRIVATE_IPV4_PATTERNS = [
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
];

export function validateK40Config(config) {
  const ipAddress = String(config?.ipAddress || '').trim();
  const port = Number(config?.port ?? 4370);
  const timeoutMs = Number(config?.timeoutMs ?? 8000);

  if (net.isIP(ipAddress) !== 4
    || !PRIVATE_IPV4_PATTERNS.some((pattern) => pattern.test(ipAddress))) {
    throw new Error('عنوان جهاز البصمة يجب أن يكون IPv4 داخل الشبكة المحلية');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('بورت جهاز البصمة غير صالح');
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 60000) {
    throw new Error('مهلة الاتصال غير صالحة');
  }

  return { ipAddress, port, timeoutMs };
}

export function cleanDeviceText(value) {
  return String(value ?? '').split('\0', 1)[0].trim();
}

function parseDeviceOption(response) {
  if (!Buffer.isBuffer(response) || response.length < 8) {
    throw new Error('Invalid device option response');
  }
  const text = cleanDeviceText(response.subarray(8).toString('ascii'));
  const separator = text.indexOf('=');
  return separator >= 0 ? text.slice(separator + 1).replaceAll('=', '') : text;
}

const wait = (milliseconds) => new Promise((resolve) => {
  setTimeout(resolve, milliseconds);
});

export class K40Client {
  constructor(config) {
    this.config = validateK40Config(config);
    this.communicationKey = 0;
    this.client = null;
  }

  async connect() {
    if (this.client?.isConnected()) return;

    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const client = new ZKAttendanceClient(
        this.config.ipAddress,
        this.config.port,
        this.config.timeoutMs,
        undefined,
        {
          warn: (message) => console.warn(`[Fingerprint] ${message}`),
          error: (message) => console.error(`[Fingerprint] ${message}`),
        },
      );
      installTcpAuth(client, this.communicationKey);

      try {
        await client.createSocket();
        if (!client.isConnected()) throw new Error('تعذر إنشاء جلسة مع جهاز البصمة');
        this.client = client;
        return;
      } catch (error) {
        if (attempt < maxAttempts && isTransientFingerprintError(error)) {
          console.warn(`[Fingerprint] Transient connection failure; retrying (${attempt}/${maxAttempts})`);
          await wait(350);
          continue;
        }
        throw toFingerprintError(error, 'تعذر الاتصال بجهاز البصمة');
      }
    }
  }

  ensureConnected() {
    if (!this.client?.isConnected()) throw new Error('جهاز البصمة غير متصل');
    return this.client;
  }

  async getIdentity() {
    const client = this.ensureConnected();
    // The device protocol allows only one in-flight command per socket.
    const serialResponse = await client.executeCmd(11, Buffer.from('~SerialNumber\0', 'ascii'));
    const deviceName = await client.getDeviceName();
    const firmware = await client.getFirmware();
    const platform = await client.getPlatform();

    return {
      serialNumber: parseDeviceOption(serialResponse),
      deviceName: cleanDeviceText(deviceName),
      firmware: cleanDeviceText(firmware),
      platform: cleanDeviceText(platform),
      transport: client.getConnectionType(),
    };
  }

  async getDeviceTime() {
    return this.ensureConnected().getTime();
  }

  async setDeviceTime(date) {
    // CMD_SET_TIME (202); the device counts every month as 31 days.
    const days = (date.getFullYear() % 100) * 12 * 31 + date.getMonth() * 31 + date.getDate() - 1;
    const seconds = (date.getHours() * 60 + date.getMinutes()) * 60 + date.getSeconds();
    const payload = Buffer.alloc(4);
    payload.writeUInt32LE(days * 86400 + seconds);
    await this.ensureConnected().executeCmd(202, payload);
  }

  async getInfo() {
    return this.ensureConnected().getInfo();
  }

  async getUsers() {
    const result = await this.ensureConnected().getUsers();
    const users = Array.isArray(result?.data) ? result.data : [];
    return users.map((user) => ({
      uid: user.uid ?? null,
      deviceUserId: String(user.userId ?? user.uid ?? ''),
      name: cleanDeviceText(user.name),
      role: user.role ?? 0,
    }));
  }

  async getAttendanceLogs() {
    const result = await this.ensureConnected().getAttendances();
    const logs = Array.isArray(result?.data) ? result.data : [];

    return logs.map((log) => {
      const timestamp = new Date(log.recordTime ?? log.attTime);
      if (Number.isNaN(timestamp.getTime())) return null;
      return {
        deviceUserId: String(log.deviceUserId ?? log.userId ?? ''),
        timestamp,
      };
    }).filter((log) => log?.deviceUserId);
  }

  async disconnect() {
    const client = this.client;
    this.client = null;
    if (client?.isConnected()) await client.disconnect();
  }
}

export default K40Client;
