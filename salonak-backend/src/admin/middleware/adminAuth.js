/**
 * Admin Authentication Middleware
 * Protects admin routes from unauthenticated access
 */

/**
 * Require admin session — redirect to login if not authenticated
 */
export const isAdminLoggedIn = (req, res, next) => {
  if (req.session && req.session.adminId && req.session.isAdmin === true) {
    // Refresh session activity
    req.session.lastActivity = Date.now();
    return next();
  }

  // Store the intended URL for redirect after login
  req.session.returnTo = req.originalUrl;
  req.session.flash = { type: 'error', message: 'Please log in to access the admin panel.' };
  return res.redirect('/admin/login');
};

/**
 * Redirect to dashboard if already logged in
 */
export const isNotLoggedIn = (req, res, next) => {
  if (req.session && req.session.adminId && req.session.isAdmin === true) {
    return res.redirect('/admin/dashboard');
  }
  return next();
};
