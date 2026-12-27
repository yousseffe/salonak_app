const COMMAND_CONNECT = 1000;
const COMMAND_AUTH = 1102;
const ACK_OK = 2000;
const ACK_UNAUTH = 2005;
const UINT16_MAX = 65535;

function checksum(buffer) {
  let value = 0;
  for (let index = 0; index < buffer.length; index += 2) {
    value += index === buffer.length - 1
      ? buffer[index]
      : buffer.readUInt16LE(index);
    value %= UINT16_MAX;
  }
  return UINT16_MAX - value - 1;
}

function createTcpPacket(command, sessionId, replyId, data = Buffer.alloc(0)) {
  const payload = Buffer.alloc(8 + data.length);
  payload.writeUInt16LE(command, 0);
  payload.writeUInt16LE(0, 2);
  payload.writeUInt16LE(sessionId, 4);
  payload.writeUInt16LE(replyId, 6);
  data.copy(payload, 8);
  payload.writeUInt16LE(checksum(payload), 2);
  payload.writeUInt16LE((replyId + 1) % UINT16_MAX, 6);

  const tcpHeader = Buffer.from([80, 80, 130, 125, 19, 0, 0, 0]);
  tcpHeader.writeUInt16LE(payload.length, 4);
  return Buffer.concat([tcpHeader, payload]);
}

function removeTcpHeader(packet) {
  if (packet.length < 16) {
    throw new Error('Invalid ZK TCP response');
  }
  return packet.subarray(8);
}

export function makeCommKey(key, sessionId, ticks = 50) {
  if (!Number.isInteger(key) || key < 0 || key > 999999) {
    throw new Error('Communication key must be an integer between 0 and 999999');
  }

  let reversed = 0;
  for (let index = 0; index < 32; index += 1) {
    reversed = ((reversed << 1) | ((key >>> index) & 1)) >>> 0;
  }

  const mixed = Buffer.alloc(4);
  mixed.writeUInt32LE((reversed + sessionId) >>> 0, 0);
  mixed[0] ^= 'Z'.charCodeAt(0);
  mixed[1] ^= 'K'.charCodeAt(0);
  mixed[2] ^= 'S'.charCodeAt(0);
  mixed[3] ^= 'O'.charCodeAt(0);

  const swapped = Buffer.from([mixed[2], mixed[3], mixed[0], mixed[1]]);
  const tickByte = ticks & 0xff;
  return Buffer.from([
    swapped[0] ^ tickByte,
    swapped[1] ^ tickByte,
    tickByte,
    swapped[3] ^ tickByte,
  ]);
}

/**
 * Probe-only compatibility for firmware that always requests CMD_AUTH, even
 * when its configured communication key is zero. The candidate SDK currently
 * treats CMD_ACK_UNAUTH as terminal and does not expose its TCP transport.
 * Keep this boundary out of the production client selection.
 */
export function installTcpAuthCompatibility(client, communicationKey = 0) {
  const tcpClient = client?.jtcp;
  if (!tcpClient || typeof tcpClient.writeMessage !== 'function') {
    throw new Error('The probe SDK TCP internals are incompatible with the auth adapter');
  }

  tcpClient.connect = async () => {
    const connectPacket = createTcpPacket(COMMAND_CONNECT, 0, 0);
    const connectReply = removeTcpHeader(await tcpClient.writeMessage(connectPacket, true));
    const command = connectReply.readUInt16LE(0);
    const sessionId = connectReply.readUInt16LE(4);

    tcpClient.sessionId = sessionId;
    tcpClient.replyId = 0;

    if (command === ACK_OK) return true;
    if (command !== ACK_UNAUTH) {
      throw new Error(`Device rejected CMD_CONNECT with response ${command}`);
    }

    const authReply = await tcpClient.executeCmd(
      COMMAND_AUTH,
      makeCommKey(communicationKey, sessionId),
    );
    return Boolean(authReply);
  };
}
