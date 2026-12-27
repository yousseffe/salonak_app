import 'dotenv/config';

// لا توجد قيم افتراضية للأسرار: السيرفر لا يعمل بدونها.
const REQUIRED = ['MONGODB_URI', 'JWT_SECRET', 'SESSION_SECRET', 'DESKTOP_API_KEY', 'DEVICE_SIGNING_KEY'];
const missing = REQUIRED.filter((name) => !process.env[name]);

if (missing.length) {
  throw new Error(`Missing environment variables: ${missing.join(', ')} — run "npm run setup" (see .env.example)`);
}

export const SUPPORT_MESSAGE =
  process.env.SUPPORT_MESSAGE || 'تم إيقاف النظام. يرجى التواصل مع الدعم الفني لصالونك لإعادة فتح السيستم.';
