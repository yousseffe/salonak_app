import { describe, expect, it } from 'vitest';
import {
  cleanDeviceText,
  parseDeviceOption,
  parseProbeArgs,
  safeError,
  summarizeLogs,
  summarizeUsers,
} from '../scripts/fingerprint/probe-utils.js';
import { installTcpAuthCompatibility, makeCommKey } from '../scripts/fingerprint/zk-tcp-auth.js';

describe('K40 capability probe utilities', () => {
  it('parses a safe private-LAN target and optional read-only probes', () => {
    expect(parseProbeArgs([
      '--ip', '192.168.1.7',
      '--port', '4370',
      '--timeout', '9000',
      '--include-logs',
      '--realtime-seconds', '30',
    ])).toEqual({
      ip: '192.168.1.7',
      port: 4370,
      timeoutMs: 9000,
      inboundPort: undefined,
      includeLogs: true,
      realtimeSeconds: 30,
      help: false,
    });
  });

  it.each(['8.8.8.8', 'example.com', '999.1.1.1'])('rejects unsafe or invalid target %s', (ip) => {
    expect(() => parseProbeArgs(['--ip', ip])).toThrow();
  });

  it('never includes passwords or card numbers in user summaries', () => {
    const summary = summarizeUsers({
      data: [{ uid: 1, userId: '25', name: 'Ahmed', role: 0, password: 'secret', cardno: 987654 }],
    });

    expect(summary).toEqual({
      count: 1,
      sample: [{ uid: 1, userId: '25', role: 0 }],
    });
    expect(JSON.stringify(summary)).not.toContain('Ahmed');
    expect(JSON.stringify(summary)).not.toContain('secret');
    expect(JSON.stringify(summary)).not.toContain('987654');
  });

  it('summarizes only the last five attendance records', () => {
    const data = Array.from({ length: 7 }, (_, index) => ({
      deviceUserId: index + 1,
      recordTime: new Date(2026, 0, index + 1),
      ip: '192.168.1.7',
    }));

    const summary = summarizeLogs({ data });

    expect(summary.count).toBe(7);
    expect(summary.sample.map((record) => record.deviceUserId)).toEqual([3, 4, 5, 6, 7]);
  });

  it('normalizes nested SDK errors without exposing arbitrary payloads', () => {
    const result = safeError({
      name: 'ZKError',
      err: { message: 'Timed out', code: 'ETIMEDOUT', secret: 'hidden' },
      command: 'GET_USERS',
    });

    expect(result).toEqual({
      name: 'ZKError',
      message: 'Timed out',
      code: 'ETIMEDOUT',
      command: 'GET_USERS',
    });
  });

  it('cleans null-terminated device text and parses option responses', () => {
    expect(cleanDeviceText('K40 Pro/ID\0ignored')).toBe('K40 Pro/ID');

    const response = Buffer.concat([
      Buffer.alloc(8),
      Buffer.from('~SerialNumber=A6F5=12960184\0'),
    ]);
    expect(parseDeviceOption(response, '~SerialNumber')).toBe('A6F512960184');
  });

  it('creates the reference ZK communication-key payload for key zero', () => {
    expect(makeCommKey(0, 51119).toString('hex')).toBe('617d32be');
  });

  it('rejects unsupported communication-key values', () => {
    expect(() => makeCommKey(-1, 1)).toThrow();
    expect(() => makeCommKey(1000000, 1)).toThrow();
  });

  it('fails closed if the probe SDK internals change', () => {
    expect(() => installTcpAuthCompatibility({})).toThrow(/incompatible/);
  });
});
