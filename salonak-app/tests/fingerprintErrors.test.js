import { describe, expect, it } from 'vitest';
import {
  fingerprintErrorCode,
  isTransientFingerprintError,
  toFingerprintError,
} from '../electron/fingerprint/fingerprintErrors.js';

describe('fingerprint error normalization', () => {
  it('turns a nested SDK host error into a serializable Arabic Error', () => {
    const sdkError = {
      err: Object.assign(new Error('connect EHOSTUNREACH 192.168.1.7:4370'), {
        code: 'EHOSTUNREACH',
      }),
      command: 'TCP CONNECT',
      ip: '192.168.1.7',
    };

    const result = toFingerprintError(sdkError);

    expect(result).toBeInstanceOf(Error);
    expect(result.name).toBe('FingerprintError');
    expect(result.code).toBe('EHOSTUNREACH');
    expect(result.command).toBe('TCP CONNECT');
    expect(result.message).toMatch(/جهاز البصمة/);
    expect(String(result)).not.toContain('[object Object]');
  });

  it('recognizes only retryable network failures', () => {
    expect(fingerprintErrorCode({ err: { code: 'ETIMEDOUT' } })).toBe('ETIMEDOUT');
    expect(isTransientFingerprintError({ err: { code: 'ETIMEDOUT' } })).toBe(true);
    expect(isTransientFingerprintError({ err: { code: 'ECONNREFUSED' } })).toBe(false);
  });

  it('preserves useful application validation messages', () => {
    expect(toFingerprintError(new Error('عنوان الجهاز غير صالح')).message)
      .toBe('عنوان الجهاز غير صالح');
  });
});
