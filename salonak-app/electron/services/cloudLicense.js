/**
 * Device check against the booking backend.
 *
 * The server signs every answer (Ed25519), so a saved answer cannot be edited
 * and a fake server cannot unlock the app. When the server is unreachable the
 * last signed answer is used for a limited number of days.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CLOUD_CONFIG_PATH = path.join(__dirname, '../config/cloud.json');

const DAY = 24 * 60 * 60 * 1000;
const CLOCK_TOLERANCE = 60 * 60 * 1000;

/** null = this build has no server, keep the local device lock. */
export function loadCloudConfig(file = CLOUD_CONFIG_PATH) {
  if (!fs.existsSync(file)) return null;
  // A broken file must not silently switch the protection off, so let it throw.
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!config.apiUrl || !config.apiKey || !config.publicKey) {
    throw new Error('cloud.json must contain apiUrl, apiKey and publicKey');
  }
  return config;
}

function readSigned(envelope, publicKey) {
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
    const valid = crypto.verify(null, Buffer.from(envelope.payload), key, Buffer.from(envelope.signature, 'base64'));
    return valid ? JSON.parse(envelope.payload) : null;
  } catch {
    return null;
  }
}

async function askServer(config, hardwareId, fetchImpl) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const url = `${config.apiUrl.replace(/\/$/, '')}/api/auth/device-status/${hardwareId}?nonce=${nonce}`;
  const response = await fetchImpl(url, {
    headers: { 'X-API-Key': config.apiKey },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return null;
  const envelope = await response.json();
  const data = readSigned(envelope, config.publicKey);
  // The nonce stops an old "authorized" answer from being replayed.
  if (!data || data.nonce !== nonce || data.hardwareId !== hardwareId) return null;
  return { data, envelope: { payload: envelope.payload, signature: envelope.signature } };
}

function readCache(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeCache(file, value) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(value), 'utf8');
  } catch (error) {
    console.error('Failed to save the device license cache:', error.message);
  }
}

export async function checkCloudAccess({ config, hardwareId, cacheFile, fetchImpl = fetch, now = Date.now() }) {
  const result = (data, source) => ({
    status: data.authorized ? 'ALLOWED' : 'DENIED',
    source,
    currentHwid: hardwareId,
    clientName: data.clientName,
    message: data.message
  });
  const denied = (message) => ({ status: 'DENIED', source: 'offline', currentHwid: hardwareId, message });

  try {
    const answer = await askServer(config, hardwareId, fetchImpl);
    if (answer) {
      writeCache(cacheFile, { ...answer.envelope, lastSeenAt: now });
      return result(answer.data, 'server');
    }
  } catch {
    // Offline or server down: fall through to the saved answer.
  }

  const cache = readCache(cacheFile);
  const data = cache && readSigned(cache, config.publicKey);
  if (!data || data.hardwareId !== hardwareId) {
    return denied('لازم تتصل بالإنترنت أول مرة عشان يتم تفعيل الجهاز.');
  }
  if (!data.authorized) return result(data, 'offline');

  const lastSeenAt = Math.max(Number(cache.lastSeenAt) || 0, data.issuedAt);
  if (now < lastSeenAt - CLOCK_TOLERANCE) {
    return denied('تاريخ الجهاز غير مظبوط. اتصل بالإنترنت للتأكد من الترخيص.');
  }
  if (now - data.issuedAt > (config.offlineGraceDays ?? 7) * DAY) {
    return denied('البرنامج بقاله فترة من غير إنترنت. اتصل بالإنترنت للتأكد من الترخيص.');
  }

  writeCache(cacheFile, { ...cache, lastSeenAt: Math.max(lastSeenAt, now) });
  return result(data, 'offline');
}
