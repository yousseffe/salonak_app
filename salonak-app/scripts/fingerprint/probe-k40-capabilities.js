#!/usr/bin/env node

import ZKAttendanceClient from 'zk-attendance-sdk';
import {
  cleanDeviceText,
  parseDeviceOption,
  parseProbeArgs,
  safeError,
  summarizeLogs,
  summarizeUsers,
} from './probe-utils.js';
import { installTcpAuthCompatibility } from './zk-tcp-auth.js';

const HELP = `
K40 Pro read-only capability probe

Usage:
  npm run fingerprint:probe -- --ip 192.168.1.7 [options]

Options:
  --port <number>              Device port (default: 4370)
  --timeout <milliseconds>     Command timeout (default: 8000)
  --inbound-port <number>      Local UDP port when UDP fallback is needed
  --include-logs               Download and summarize stored attendance logs
  --realtime-seconds <number>  Listen for live punches for up to 600 seconds
  --help                       Show this help

This command is read-only. It does not create/delete users, change time,
restart the device, or clear attendance logs.
`;

const options = parseProbeArgs(process.argv.slice(2));

if (options.help) {
  process.stdout.write(HELP);
  process.exit(0);
}

const results = [];
let client;
let disconnecting = false;

function printValue(value) {
  return JSON.stringify(value, (_key, item) => {
    if (item instanceof Date) return item.toISOString();
    if (Buffer.isBuffer(item)) return `[Buffer ${item.length} bytes]`;
    return item;
  }, 2);
}

async function capability(name, operation) {
  const startedAt = Date.now();
  try {
    const value = await operation();
    const result = { name, status: 'PASS', durationMs: Date.now() - startedAt, value };
    results.push(result);
    console.log(`\n[PASS] ${name} (${result.durationMs} ms)`);
    if (value !== undefined) console.log(printValue(value));
    return value;
  } catch (error) {
    const result = {
      name,
      status: 'FAIL',
      durationMs: Date.now() - startedAt,
      error: safeError(error),
    };
    results.push(result);
    console.error(`\n[FAIL] ${name} (${result.durationMs} ms)`);
    console.error(printValue(result.error));
    return undefined;
  }
}

async function disconnect() {
  if (!client || disconnecting || !client.isConnected()) return;
  disconnecting = true;
  try {
    await client.disconnect();
  } catch (error) {
    console.error('\n[WARN] Disconnect failed:', printValue(safeError(error)));
  }
}

process.once('SIGINT', async () => {
  console.log('\nStopping realtime probe...');
  await disconnect();
  process.exit(130);
});

async function main() {
  console.log('ZKTeco K40 Pro capability probe');
  console.log(`Target: ${options.ip}:${options.port}`);
  console.log('Mode: read-only');

  client = new ZKAttendanceClient(
    options.ip,
    options.port,
    options.timeoutMs,
    options.inboundPort,
    {
      warn: (message) => console.warn(`[SDK WARN] ${message}`),
      error: (message) => console.error(`[SDK ERROR] ${message}`),
    },
  );
  installTcpAuthCompatibility(client, 0);

  await capability('connect', async () => {
    await client.createSocket(
      (error) => console.error('[SOCKET ERROR]', printValue(safeError(error))),
      (protocol) => console.warn(`[SOCKET CLOSED] ${protocol}`),
    );
    return {
      connected: client.isConnected(),
      transport: client.getConnectionType(),
    };
  });

  if (!client.isConnected()) {
    process.exitCode = 1;
    return;
  }

  await capability('deviceInfo', () => client.getInfo());
  await capability('serialNumber', async () => parseDeviceOption(
    await client.executeCmd(11, Buffer.from('~SerialNumber\0', 'ascii')),
    '~SerialNumber',
  ));
  await capability('deviceName', async () => cleanDeviceText(await client.getDeviceName()));
  await capability('deviceVersion', async () => cleanDeviceText(await client.getDeviceVersion()));
  await capability('firmware', async () => cleanDeviceText(await client.getFirmware()));
  await capability('platform', async () => cleanDeviceText(await client.getPlatform()));
  await capability('operatingSystem', async () => cleanDeviceText(await client.getOS()));
  await capability('deviceTime', async () => {
    const deviceTime = await client.getTime();
    return {
      deviceTime,
      computerTime: new Date(),
      driftSeconds: Math.round((deviceTime.getTime() - Date.now()) / 1000),
    };
  });
  await capability('attendanceSize', () => client.getAttendanceSize());
  await capability('users', async () => summarizeUsers(await client.getUsers()));

  if (options.includeLogs) {
    await capability('attendanceLogs', async () => summarizeLogs(await client.getAttendances(
      (received, total) => process.stdout.write(`\rDownloading logs: ${received}/${total}`),
    )));
    process.stdout.write('\n');
  } else {
    results.push({ name: 'attendanceLogs', status: 'NOT_TESTED' });
  }

  if (options.realtimeSeconds > 0) {
    let eventCount = 0;
    await capability('realtimeSubscription', async () => {
      await client.getRealTimeLogs((event) => {
        eventCount += 1;
        console.log(`\n[REALTIME EVENT ${eventCount}] ${printValue({
          userId: event?.userId ?? null,
          attTime: event?.attTime ?? null,
        })}`);
      });
      console.log(`\nListening for realtime punches for ${options.realtimeSeconds} seconds.`);
      console.log('Place a registered finger on the K40 now...');
      await new Promise((resolve) => setTimeout(resolve, options.realtimeSeconds * 1000));
      return { eventCount };
    });
  } else {
    results.push({ name: 'realtimeSubscription', status: 'NOT_TESTED' });
  }

  const failed = results.filter((result) => result.status === 'FAIL').length;
  const passed = results.filter((result) => result.status === 'PASS').length;
  const notTested = results.filter((result) => result.status === 'NOT_TESTED').length;
  console.log('\nCapability summary');
  console.log(printValue({ passed, failed, notTested, results }));
  if (failed > 0) process.exitCode = 2;
}

try {
  await main();
} catch (error) {
  console.error('\n[FATAL]', printValue(safeError(error)));
  process.exitCode = 1;
} finally {
  await disconnect();
}
