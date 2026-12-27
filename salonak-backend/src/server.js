import './config/env.js';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/database.js';
import { securityHeaders, sanitizeData, preventXSS, customSecurity } from './middleware/security.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { seedSuperAdmin } from './admin/seedSuperAdmin.js';

// ES Module __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import API routes
import serviceRoutes from './routes/services.js';
import bookingRoutes from './routes/bookings.js';
import analyticsRoutes from './routes/analytics.js';
import uploadRoutes from './routes/upload.js';
import authRoutes from './routes/auth.js';
import settingsRoutes from './routes/settings.js';
import seoRoutes from './routes/seo.js';
import systemLogRoutes from './routes/systemLogs.js';

// Import Admin MVC routes
import adminRoutes from './admin/routes/adminRoutes.js';

// ── Initialize Express ────────────────────────────────────────────────────────
const app = express();

// ── Trust Proxy ───────────────────────────────────────────────────────────────
app.set('trust proxy', 1);

// ── View Engine: EJS for Admin Panel ─────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'admin/views'));

// ── Lazy Database & Seeding Middleware (Serverless Safe) ─────────────────────
let seeding = null;

app.use(async (req, res, next) => {
  try {
    await connectDB();
    // أول طلب بيستنى إنشاء الحسابات، والباقي بيستخدم نفس الـ promise
    seeding ??= seedSuperAdmin();
    await seeding;
    next();
  } catch (error) {
    console.error('❌ Database middleware connection error:', error.message);
    next(error);
  }
});

// ── Security Middleware ───────────────────────────────────────────────────────
app.use(securityHeaders);
app.use(customSecurity);

// ── Cookie Parser ─────────────────────────────────────────────────────────────
app.use(cookieParser(process.env.SESSION_SECRET));

// ── Session Middleware (for Admin Panel) ──────────────────────────────────────
const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

app.use(session({
  name: 'admin_sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'admin_sessions',
    ttl: 8 * 60 * 60, // 8 hours
    autoRemove: 'native'
  }),
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax', // لوحة الإدارة على نفس الدومين، وده بيمنع CSRF
    maxAge: 8 * 60 * 60 * 1000 // 8 hours
  }
}));

// ── CORS (API only) ───────────────────────────────────────────────────────────
// 'null' هو Origin تطبيق الديسكتوب (file://)
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'null',
  'http://localhost:8080',
  'http://localhost:5173'
].filter(Boolean).map((origin) => origin.replace(/\/$/, ''));

app.use('/api', cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)),
  credentials: true,
  optionsSuccessStatus: 200
}));

// ── Body Parser ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Data Sanitization ─────────────────────────────────────────────────────────
app.use(sanitizeData);
app.use(preventXSS);

// ── Compression ───────────────────────────────────────────────────────────────
app.use(compression());

// ── Request Logging ───────────────────────────────────────────────────────────
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ── Rate Limiting (API only) ──────────────────────────────────────────────────
app.use('/api', apiLimiter);

// ── ADMIN PANEL ROUTES (MVC — EJS rendered) ──────────────────────────────────
app.use('/admin', adminRoutes);

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'production'
  });
});

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/system-logs', systemLogRoutes);
app.use('/api', seoRoutes);

// ── Root Endpoint ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Salonak Booking API',
    version: '1.0.0',
    adminPanel: '/admin',
    endpoints: {
      auth: '/api/auth',
      services: '/api/services',
      bookings: '/api/bookings',
      analytics: '/api/analytics',
      upload: '/api/upload',
      settings: '/api/settings',
      systemLogs: '/api/system-logs',
      health: '/health'
    }
  });
});

// ── 404 Handler ───────────────────────────────────────────────────────────────
app.use(notFound);

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use(errorHandler);

// ── Start Local Server (Only if not running on Vercel) ────────────────────────
if (process.env.VERCEL !== '1') {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`🚀 Salonak Booking API running on port ${PORT}`);
  });
}

export default app;
