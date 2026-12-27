const { existsSync } = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

if (process.platform !== 'darwin') process.exit(0);

const plistPath = path.join(
  __dirname,
  '..',
  'node_modules',
  'electron',
  'dist',
  'Electron.app',
  'Contents',
  'Info.plist',
);
const key = 'NSLocalNetworkUsageDescription';
const description = 'يحتاج Salonak إلى الاتصال بجهاز البصمة الموجود على الشبكة المحلية لتسجيل الحضور والانصراف.';

if (!existsSync(plistPath)) {
  console.warn('[macOS] Electron Info.plist was not found; run npm install before npm run dev.');
  process.exit(0);
}

function setPlistString(name, value) {
  const currentValue = spawnSync('/usr/bin/plutil', ['-extract', name, 'raw', plistPath], {
    encoding: 'utf8',
  });
  const operation = currentValue.status === 0 ? '-replace' : '-insert';
  const update = spawnSync(
    '/usr/bin/plutil',
    [operation, name, '-string', value, plistPath],
    { encoding: 'utf8' },
  );

  if (update.status !== 0) {
    const details = String(update.stderr || update.stdout || '').trim();
    throw new Error(`Could not set ${name} in Electron Info.plist: ${details}`);
  }
}

setPlistString(key, description);
setPlistString('CFBundleIdentifier', 'com.salonak.dev');
setPlistString('CFBundleName', 'Salonak Dev');
setPlistString('CFBundleDisplayName', 'Salonak Dev');

const signing = spawnSync(
  '/usr/bin/codesign',
  ['--force', '--deep', '--sign', '-', '--identifier', 'com.salonak.dev', path.dirname(path.dirname(plistPath))],
  { encoding: 'utf8' },
);
if (signing.status !== 0) {
  const details = String(signing.stderr || signing.stdout || '').trim();
  throw new Error(`Could not ad-hoc sign the Electron development bundle: ${details}`);
}

console.log('[macOS] Electron development identity and local-network usage are configured.');

