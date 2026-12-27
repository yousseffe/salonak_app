const HOST_UNREACHABLE_MESSAGE = process.platform === 'darwin'
  ? 'تعذر وصول التطبيق إلى جهاز البصمة. افتح إعدادات النظام > الخصوصية والأمان > الشبكة المحلية، ثم فعّل Electron أو Salonak وحاول مرة أخرى.'
  : 'جهاز البصمة غير متاح على الشبكة حالياً. تأكد من الكابل أو الشبكة وأن الجهاز على IP الصحيح، ثم حاول مرة أخرى.';

const NETWORK_ERROR_MESSAGES = {
  EHOSTUNREACH: HOST_UNREACHABLE_MESSAGE,
  ENETUNREACH: 'لا يوجد مسار شبكة من الكمبيوتر إلى جهاز البصمة. تأكد أن الجهاز والكمبيوتر على نفس الشبكة.',
  ECONNREFUSED: 'جهاز البصمة ظاهر على الشبكة لكنه رفض الاتصال على البورت 4370. راجع إعدادات الاتصال في الجهاز.',
  ETIMEDOUT: 'انتهت مهلة الاتصال بجهاز البصمة. تأكد أن الجهاز يعمل وأن IP والبورت صحيحان.',
  ECONNRESET: 'انقطع الاتصال بجهاز البصمة أثناء الطلب. قد يكون هناك برنامج آخر متصل بالجهاز؛ حاول مرة أخرى.',
  EADDRNOTAVAIL: 'تعذر استخدام عنوان الشبكة المحلي للاتصال بجهاز البصمة. أعد توصيل الشبكة ثم حاول مرة أخرى.',
};

const TRANSIENT_NETWORK_CODES = new Set([
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ETIMEDOUT',
  'ECONNRESET',
  'EADDRNOTAVAIL',
]);

function nestedError(error) {
  return error && typeof error === 'object' && 'err' in error ? error.err : error;
}

export function fingerprintErrorCode(error) {
  const nested = nestedError(error);
  return String(nested?.code || error?.code || '').trim() || null;
}

export function isTransientFingerprintError(error) {
  return TRANSIENT_NETWORK_CODES.has(fingerprintErrorCode(error));
}

export function toFingerprintError(error, fallback = 'تعذر تنفيذ طلب جهاز البصمة') {
  const nested = nestedError(error);
  const code = fingerprintErrorCode(error);
  const originalMessage = typeof nested?.message === 'string'
    ? nested.message.trim()
    : typeof error?.message === 'string'
      ? error.message.trim()
      : '';

  const message = NETWORK_ERROR_MESSAGES[code]
    || (originalMessage && originalMessage !== '[object Object]' ? originalMessage : fallback);
  const normalized = new Error(message);
  normalized.name = 'FingerprintError';
  if (code) normalized.code = code;
  if (typeof error?.command === 'string') normalized.command = error.command;
  return normalized;
}
