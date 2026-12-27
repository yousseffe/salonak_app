import express from 'express';
import { loginLimiter } from '../middleware/rateLimiter.js';
import { signDeviceStatus } from '../utils/deviceSignature.js';
import { SUPPORT_MESSAGE } from '../config/env.js';
import { login, getMe, logout } from '../controllers/authController.js';
import { isDesktopSystemRequest, protect } from '../middleware/auth.js';
import AuthorizedDevice from '../models/AuthorizedDevice.js';

const router = express.Router();

// Public routes
router.post('/login', loginLimiter, login);

// Protected routes
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);

/**
 * @desc    Check if a desktop device is authorized to run
 * @route   GET /api/auth/device-status/:hardwareId
 * @access  Desktop API Key only (X-API-Key header)
 */
router.get('/device-status/:hardwareId', async (req, res) => {
  // Require Desktop API Key
  if (!isDesktopSystemRequest(req)) {
    return res.status(401).json({
      success: false,
      authorized: false,
      message: 'Unauthorized: invalid API key'
    });
  }

  const hardwareId = String(req.params.hardwareId || '').trim();
  const nonce = String(req.query.nonce || '');
  if (!/^[a-f0-9]{64}$/.test(hardwareId) || !/^[a-f0-9]{16,64}$/.test(nonce)) {
    return res.status(400).json({ success: false, message: 'Invalid hardware ID or nonce' });
  }

  // الرد موقَّع، فالتطبيق يقدر يتأكد إنه جاي من السيرفر ده فعلاً ومش متعدل
  const reply = (authorized, message, clientName = null) =>
    res.json({ success: true, ...signDeviceStatus({ hardwareId, nonce, authorized, message, clientName }) });

  try {
    const device = await AuthorizedDevice.findOne({ hardwareId });

    if (!device) {
      return reply(false, 'الجهاز غير مسجل. ابعت معرف الجهاز للدعم الفني لتفعيله.');
    }

    await device.recordCheck(req.ip);

    if (!device.isActive) {
      return reply(false, SUPPORT_MESSAGE, device.clientName);
    }

    return reply(true, 'Device authorized', device.clientName);
  } catch (error) {
    console.error('❌ Device status check error:', error);
    return res.status(500).json({ success: false, message: 'Server error during device check' });
  }
});

export default router;
