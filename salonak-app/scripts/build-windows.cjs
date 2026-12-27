const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { assertWindowsX64Binary } = require('./verify-native-modules.cjs');

const projectDir = path.resolve(__dirname, '..');
const sqliteDir = path.join(projectDir, 'node_modules', 'sqlite3');
const sqliteBinary = path.join(sqliteDir, 'build', 'Release', 'node_sqlite3.node');
const forgeMeta = path.join(sqliteDir, 'build', 'Release', '.forge-meta');
const prebuildInstall = path.join(projectDir, 'node_modules', 'prebuild-install', 'bin.js');
const electronBuilder = path.join(projectDir, 'node_modules', 'electron-builder', 'cli.js');
const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'salonak-native-backup-'));

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: projectDir,
    env: process.env,
    stdio: 'inherit',
    ...options,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${command} exited with code ${result.status}`);
  }
}

function backupFile(source, name) {
  if (!fs.existsSync(source)) return false;
  fs.copyFileSync(source, path.join(backupDir, name));
  return true;
}

function restoreFile(target, name, existed) {
  const backup = path.join(backupDir, name);
  if (existed) {
    fs.copyFileSync(backup, target);
  } else if (fs.existsSync(target)) {
    fs.rmSync(target);
  }
}

const hadSqliteBinary = backupFile(sqliteBinary, 'node_sqlite3.node');
const hadForgeMeta = backupFile(forgeMeta, 'forge-meta');

try {
  run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build:vite']);

  run(
    process.execPath,
    [
      prebuildInstall,
      '--platform=win32',
      '--arch=x64',
      '--runtime=napi',
      '--target=6',
      '--force',
    ],
    { cwd: sqliteDir },
  );

  assertWindowsX64Binary(sqliteBinary);
  console.log(`Prepared Windows x64 sqlite3 native module: ${sqliteBinary}`);

  run(
    process.execPath,
    [electronBuilder, '--win', '--x64', '--config', 'electron-builder.json'],
    {
      env: {
        ...process.env,
        CSC_IDENTITY_AUTO_DISCOVERY: 'false',
      },
    },
  );
} finally {
  restoreFile(sqliteBinary, 'node_sqlite3.node', hadSqliteBinary);
  restoreFile(forgeMeta, 'forge-meta', hadForgeMeta);
  fs.rmSync(backupDir, { recursive: true, force: true });
  console.log('Restored the local native module used for development.');
}
