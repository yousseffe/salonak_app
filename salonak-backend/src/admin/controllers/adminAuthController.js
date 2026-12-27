import SuperAdmin from '../../models/SuperAdmin.js';

// Rate limiting store (in-memory, per IP)
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function checkRateLimit(ip) {
  const now = Date.now();
  const record = loginAttempts.get(ip);

  if (!record || now > record.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remaining: MAX_ATTEMPTS - 1 };
  }

  if (record.count >= MAX_ATTEMPTS) {
    const minutesLeft = Math.ceil((record.resetAt - now) / 60000);
    return { allowed: false, minutesLeft };
  }

  record.count += 1;
  return { allowed: true, remaining: MAX_ATTEMPTS - record.count };
}

function resetRateLimit(ip) {
  loginAttempts.delete(ip);
}

/**
 * GET /admin/login
 * Render the login page
 */
export const getLogin = (req, res) => {
  const flash = req.session.flash || null;
  delete req.session.flash;

  return res.render('login', {
    title: 'Super Admin Login',
    flash,
    csrfToken: ''
  });
};

/**
 * POST /admin/login
 * Authenticate super admin
 */
export const postLogin = async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const { email, password } = req.body;

  // Basic input validation
  if (!email || !password) {
    req.session.flash = { type: 'error', message: 'Email and password are required.' };
    return res.redirect('/admin/login');
  }

  // Rate limit check
  const rateCheck = checkRateLimit(ip);
  if (!rateCheck.allowed) {
    req.session.flash = {
      type: 'error',
      message: `Too many login attempts. Please try again in ${rateCheck.minutesLeft} minute(s).`
    };
    return res.redirect('/admin/login');
  }

  try {
    // Find super admin (include password for comparison)
    const admin = await SuperAdmin.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!admin) {
      req.session.flash = { type: 'error', message: 'Invalid email or password.' };
      return res.redirect('/admin/login');
    }

    // Check if account is active
    if (!admin.isActive) {
      req.session.flash = { type: 'error', message: 'This account has been deactivated.' };
      return res.redirect('/admin/login');
    }

    // Check account lock
    if (admin.isLocked()) {
      const minutesLeft = Math.ceil((admin.lockUntil - Date.now()) / 60000);
      req.session.flash = {
        type: 'error',
        message: `Account temporarily locked. Try again in ${minutesLeft} minute(s).`
      };
      return res.redirect('/admin/login');
    }

    // Verify password
    const isMatch = await admin.comparePassword(password);
    if (!isMatch) {
      await admin.incrementLoginAttempts();
      req.session.flash = { type: 'error', message: 'Invalid email or password.' };
      return res.redirect('/admin/login');
    }

    // ✅ Login successful
    resetRateLimit(ip);
    await admin.resetLoginAttempts();

    // Create session
    req.session.adminId = admin._id.toString();
    req.session.adminEmail = admin.email;
    req.session.adminName = admin.name;
    req.session.isAdmin = true;
    req.session.lastActivity = Date.now();

    const returnTo = req.session.returnTo || '/admin/dashboard';
    delete req.session.returnTo;

    return res.redirect(returnTo);
  } catch (error) {
    console.error('❌ Admin login error:', error);
    req.session.flash = { type: 'error', message: 'An internal error occurred. Please try again.' };
    return res.redirect('/admin/login');
  }
};

/**
 * POST /admin/logout
 * Destroy session and redirect to login
 */
export const postLogout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Session destroy error:', err);
    }
    res.clearCookie('admin_sid');
    return res.redirect('/admin/login');
  });
};
