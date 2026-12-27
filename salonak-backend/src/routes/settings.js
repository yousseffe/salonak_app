import express from 'express';
import { getSettings, updateSettings, initializeSettings } from '../controllers/settingsController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

// Public route - anyone can view settings
router.get('/', getSettings);

// Protected routes - only admin can modify
router.put('/', protect, authorize('admin'), updateSettings);
router.post('/initialize', protect, authorize('admin'), initializeSettings);

export default router;
