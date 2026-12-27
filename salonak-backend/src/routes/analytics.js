import express from 'express';
import {
  getDashboardStats,
  getServiceAnalytics,
  getAnalyticsTimeline,
  getPlatformStats,
  getTrafficSources
} from '../controllers/analyticsController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Protected analytics routes
router.get('/dashboard', protect, getDashboardStats);
router.get('/timeline', protect, getAnalyticsTimeline);
router.get('/platforms', protect, getPlatformStats);
router.get('/sources', protect, getTrafficSources);
router.get('/service/:serviceId', protect, getServiceAnalytics);

export default router;

