import crypto from 'crypto';

let privateKey;

function getPrivateKey() {
  if (!privateKey) {
    privateKey = crypto.createPrivateKey({
      key: Buffer.from(process.env.DEVICE_SIGNING_KEY, 'base64'),
      format: 'der',
      type: 'pkcs8'
    });
  }
  return privateKey;
}

/** Ed25519 signature over the exact payload string the desktop app will parse. */
export function signDeviceStatus(data) {
  const payload = JSON.stringify({ ...data, issuedAt: Date.now() });
  const signature = crypto.sign(null, Buffer.from(payload), getPrivateKey()).toString('base64');
  return { payload, signature };
}
