// @vitest-environment node
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import { checkCloudAccess } from '../electron/services/cloudLicense.js';

const HWID = 'a'.repeat(64);
const DAY = 24 * 60 * 60 * 1000;
const keys = () => crypto.generateKeyPairSync('ed25519', {
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'der' }
});
const real = keys();
const config = { apiUrl: 'http://server', apiKey: 'k', publicKey: real.publicKey.toString('base64'), offlineGraceDays: 7 };

const sign = (data, privateKey = real.privateKey) => {
  const payload = JSON.stringify(data);
  return { payload, signature: crypto.sign(null, Buffer.from(payload), privateKey).toString('base64') };
};
const server = (authorized, { privateKey, nonce, issuedAt = Date.now() } = {}) => async (url) => ({
  ok: true,
  json: async () => sign({ hardwareId: HWID, nonce: nonce ?? new URL(url).searchParams.get('nonce'), authorized, issuedAt }, privateKey)
});
const offline = async () => { throw new Error('offline'); };

let cacheFile;
const check = (fetchImpl, now) => checkCloudAccess({ config, hardwareId: HWID, cacheFile, fetchImpl, now });

describe('cloud device license', () => {
  beforeEach(() => {
    cacheFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'license-')), 'cache.json');
  });

  it('follows the signed server answer', async () => {
    expect((await check(server(true))).status).toBe('ALLOWED');
    expect((await check(server(false))).status).toBe('DENIED');
  });

  it('works offline only within the grace period', async () => {
    await check(server(true));
    expect((await check(offline)).status).toBe('ALLOWED');
    expect((await check(offline, Date.now() + 8 * DAY)).status).toBe('DENIED');
  });

  it('stays blocked when the device goes offline after being blocked', async () => {
    await check(server(false));
    expect((await check(offline)).status).toBe('DENIED');
  });

  it('needs the internet the first time', async () => {
    expect((await check(offline)).status).toBe('DENIED');
  });

  it('rejects a fake server, a replayed answer and an edited cache', async () => {
    expect((await check(server(true, { privateKey: keys().privateKey }))).status).toBe('DENIED');
    expect((await check(server(true, { nonce: 'b'.repeat(32) }))).status).toBe('DENIED');
    await check(server(false));
    const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    cache.payload = cache.payload.replace('"authorized":false', '"authorized":true');
    fs.writeFileSync(cacheFile, JSON.stringify(cache));
    expect((await check(offline)).status).toBe('DENIED');
  });

  it('rejects a clock moved backwards', async () => {
    await check(server(true));
    expect((await check(offline, Date.now() - 2 * DAY)).status).toBe('DENIED');
  });
});
