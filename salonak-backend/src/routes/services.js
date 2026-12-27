import express from 'express';
import {
  getAllServices,
  getService,
  createService,
  updateService,
  deleteService,
  getServiceStats
} from '../controllers/serviceController.js';
import { adminLimiter } from '../middleware/rateLimiter.js';
import { trackVisit } from '../middleware/analytics.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/', getAllServices);
router.get('/:idOrSlug', trackVisit, getService);

// Admin routes (protected with JWT + rate limiting)
router.post('/', protect, adminLimiter, createService);
router.put('/:id', protect, adminLimiter, updateService);
router.delete('/:id', protect, adminLimiter, deleteService);
router.get('/:id/stats', protect, getServiceStats);

export default router;

