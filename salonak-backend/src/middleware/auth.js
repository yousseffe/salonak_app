import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { SUPPORT_MESSAGE } from '../config/env.js';
import User from '../models/User.js';

export const isDesktopSystemRequest = (req) => {
  const given = Buffer.from(String(req.headers['x-api-key'] || ''));
  const expected = Buffer.from(process.env.DESKTOP_API_KEY);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

const setDesktopAdmin = (req) => {
  req.user = {
    _id: 'desktop-admin',
    name: 'Desktop Admin',
    email: 'desktop@system',
    role: 'admin',
    isActive: true,
    source: 'desktop-system'
  };
};

/**
 * Protect routes - verify JWT token OR Desktop API Key
 */
export const protect = async (req, res, next) => {
  // ── Option 1: Desktop API Key (X-API-Key header) ──
  if (isDesktopSystemRequest(req)) {
    setDesktopAdmin(req);
    return next();
  }

  // ── Option 2: JWT Bearer Token ──
  let token;

  // Check for token in headers
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  // Check if token exists
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route'
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from token
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!req.user.isActive) {
      return res.status(401).json({
        success: false,
        message: SUPPORT_MESSAGE
      });
    }

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route'
    });
  }
};

/**
 * Grant access to specific roles
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role '${req.user.role}' is not authorized to access this route`
      });
    }
    next();
  };
};

export default {
  protect,
  authorize,
  isDesktopSystemRequest
};
