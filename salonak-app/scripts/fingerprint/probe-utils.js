import net from 'node:net';

const PRIVATE_IPV4_PATTERNS = [
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
];

function readValue(argv, index, flag) {
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

export function parseProbeArgs(argv) {
  const options = {
    ip: null,
    port: 4370,
    timeoutMs: 8000,
    inboundPort: undefined,
    includeLogs: false,
    realtimeSeconds: 0,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case '--ip':
        options.ip = readValue(argv, index, arg);
        index += 1;
        break;
      case '--port':
        options.port = Number(readValue(argv, index, arg));
        index += 1;
        break;
      case '--timeout':
        options.timeoutMs = Number(readValue(argv, index, arg));
        index += 1;
        break;
      case '--inbound-port':
        options.inboundPort = Number(readValue(argv, index, arg));
        index += 1;
        break;
      case '--include-logs':
        options.includeLogs = true;
        break;
      case '--realtime-seconds':
        options.realtimeSeconds = Number(readValue(argv, index, arg));
        index += 1;
        break;
      case '--help':
      case '-h':
        options.help = true;
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (options.help) return options;
  if (!options.ip || net.isIP(options.ip) !== 4) {
    throw new Error('--ip must be a valid IPv4 address');
  }
  if (!PRIVATE_IPV4_PATTERNS.some((pattern) => pattern.test(options.ip))) {
    throw new Error('--ip must belong to a private LAN range');
  }
  if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) {
    throw new Error('--port must be an integer between 1 and 65535');
  }
  if (!Number.isInteger(options.timeoutMs) || options.timeoutMs < 500 || options.timeoutMs > 60000) {
    throw new Error('--timeout must be between 500 and 60000 milliseconds');
  }
  if (options.inboundPort !== undefined
    && (!Number.isInteger(options.inboundPort) || options.inboundPort < 1 || options.inboundPort > 65535)) {
    throw new Error('--inbound-port must be an integer between 1 and 65535');
  }
  if (!Number.isInteger(options.realtimeSeconds)
    || options.realtimeSeconds < 0
    || options.realtimeSeconds > 600) {
    throw new Error('--realtime-seconds must be between 0 and 600');
  }

  return options;
}

export function safeError(error) {
  const nested = error?.err || error?.cause;
  return {
    name: error?.name || 'Error',
    message: error?.message || nested?.message || String(error),
    code: error?.code || nested?.code || null,
    command: error?.command || null,
  };
}

export function summarizeUsers(result) {
  const users = Array.isArray(result?.data) ? result.data : [];
  return {
    count: users.length,
    sample: users.slice(0, 5).map((user) => ({
      uid: user.uid ?? null,
      userId: user.userId ?? null,
      role: user.role ?? null,
    })),
  };
}

export function cleanDeviceText(value) {
  return String(value ?? '').split('\0', 1)[0].trim();
}

export function parseDeviceOption(response, keyword) {
  if (!Buffer.isBuffer(response) || response.length < 8) {
    throw new Error(`Invalid response for ${keyword}`);
  }

  const text = cleanDeviceText(response.subarray(8).toString('ascii'));
  const separator = text.indexOf('=');
  return separator >= 0 ? text.slice(separator + 1).replaceAll('=', '') : text;
}

export function summarizeLogs(result) {
  const logs = Array.isArray(result?.data) ? result.data : [];
  return {
    count: logs.length,
    sample: logs.slice(-5).map((log) => ({
      deviceUserId: log.deviceUserId ?? log.userId ?? null,
      recordTime: log.recordTime ?? log.attTime ?? null,
    })),
  };
}
