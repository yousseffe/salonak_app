const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const verifyNativeModules = require('./verify-native-modules.cjs');

module.exports = function afterPack(context) {
  verifyNativeModules(context);

  if (context.electronPlatformName !== 'darwin'
    || process.env.CSC_IDENTITY_AUTO_DISCOVERY !== 'false') {
    return;
  }

  const appNames = fs.readdirSync(context.appOutDir)
    .filter((name) => name.endsWith('.app'));
  if (appNames.length !== 1) {
    throw new Error(`Expected one macOS app in ${context.appOutDir}; found ${appNames.length}`);
  }

  const appPath = path.join(context.appOutDir, appNames[0]);
  const signing = spawnSync(
    '/usr/bin/codesign',
    ['--force', '--deep', '--sign', '-', appPath],
    { encoding: 'utf8' },
  );
  if (signing.status !== 0) {
    const details = String(signing.stderr || signing.stdout || '').trim();
    throw new Error(`Could not ad-hoc sign local macOS package: ${details}`);
  }

  const verification = spawnSync(
    '/usr/bin/codesign',
    ['--verify', '--deep', '--strict', appPath],
    { encoding: 'utf8' },
  );
  if (verification.status !== 0) {
    const details = String(verification.stderr || verification.stdout || '').trim();
    throw new Error(`Local macOS package signature verification failed: ${details}`);
  }

  console.log(`Ad-hoc signed and verified local macOS package: ${appPath}`);
};

