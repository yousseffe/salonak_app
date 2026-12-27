import express from 'express';
import {
  getSystemLogs,
  getSystemLogStats,
  syncSystemLogs,
} from '../controllers/systemLogController.js';
import { authorize, protect } from '../middleware/auth.js';
import { adminLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/sync', protect, adminLimiter, syncSystemLogs);
router.get('/stats', protect, authorize('admin'), getSystemLogStats);
router.get('/', protect, authorize('admin'), getSystemLogs);

export default router;
