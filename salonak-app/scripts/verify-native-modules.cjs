const fs = require('fs');
const path = require('path');

const WINDOWS_X64_MACHINE = 0x8664;

function readPeMachine(binaryPath) {
  const binary = fs.readFileSync(binaryPath);

  if (binary.length < 64 || binary[0] !== 0x4d || binary[1] !== 0x5a) {
    throw new Error(
      `Invalid Windows native module: ${binaryPath}\n` +
      'Expected a Windows PE file (MZ header). The build probably contains a macOS or Linux sqlite3 binary.',
    );
  }

  const peOffset = binary.readUInt32LE(0x3c);
  const signature = binary.subarray(peOffset, peOffset + 4);
  if (signature.toString('hex') !== '50450000') {
    throw new Error(`Invalid PE signature in native module: ${binaryPath}`);
  }

  return binary.readUInt16LE(peOffset + 4);
}

function assertWindowsX64Binary(binaryPath) {
  const machine = readPeMachine(binaryPath);
  if (machine !== WINDOWS_X64_MACHINE) {
    throw new Error(
      `Wrong native module architecture at ${binaryPath}: 0x${machine.toString(16)}. Expected x64 (0x8664).`,
    );
  }
}

function verifyWindowsNativeModules(context) {
  if (context.electronPlatformName !== 'win32') {
    return;
  }

  const sqliteBinary = path.join(
    context.appOutDir,
    'resources',
    'app.asar.unpacked',
    'node_modules',
    'sqlite3',
    'build',
    'Release',
    'node_sqlite3.node',
  );

  if (!fs.existsSync(sqliteBinary)) {
    throw new Error(
      `Windows sqlite3 native module was not packaged at: ${sqliteBinary}\n` +
      'Do not deliver this installer. Check npmRebuild and asarUnpack in electron-builder.json.',
    );
  }

  assertWindowsX64Binary(sqliteBinary);

  console.log(`Verified Windows x64 sqlite3 native module: ${sqliteBinary}`);
}

module.exports = verifyWindowsNativeModules;
module.exports.assertWindowsX64Binary = assertWindowsX64Binary;

if (require.main === module) {
  verifyWindowsNativeModules({
    electronPlatformName: 'win32',
    appOutDir: path.resolve(__dirname, '..', 'dist', 'win-unpacked'),
  });
}
