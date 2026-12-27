// Generates the secrets for one salon: the server's .env and the desktop app's cloud.json.
// Usage: npm run setup -- --url https://your-server.example.com [--email you@example.com]
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : fallback;
};

const url = arg('url', 'http://localhost:3000').replace(/\/$/, '');
const email = arg('email', 'admin@salonak.local');
const envPath = arg('env', path.join(root, '.env'));
const desktopPath = arg('desktop', path.join(root, '../salonak-app/electron/config/cloud.json'));

for (const file of [envPath, desktopPath]) {
  if (fs.existsSync(file)) {
    console.error(`${file} already exists — delete it first if you really want new secrets.`);
    process.exit(1);
  }
}

const secret = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519', {
  privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  publicKeyEncoding: { type: 'spki', format: 'der' }
});
const apiKey = `pk_${secret()}`;

fs.writeFileSync(envPath, `MONGODB_URI=mongodb://127.0.0.1:27017/salonak-booking
PORT=3000
FRONTEND_URL=http://localhost:8080
JWT_SECRET=${secret()}
SESSION_SECRET=${secret()}
DESKTOP_API_KEY=${apiKey}
DEVICE_SIGNING_KEY=${privateKey.toString('base64')}
SUPER_ADMIN_EMAIL=${email}
SUPER_ADMIN_PASSWORD=${secret(12)}
ADMIN_EMAIL=${email}
ADMIN_PASSWORD=${secret(12)}
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
`, { mode: 0o600 });

fs.writeFileSync(desktopPath, JSON.stringify({
  apiUrl: url,
  apiKey,
  publicKey: publicKey.toString('base64'),
  offlineGraceDays: 7
}, null, 2) + '\n');

console.log(`Server secrets : ${envPath}\nDesktop config : ${desktopPath}`);
console.log('The admin passwords are in the .env file. Keep it private.');
