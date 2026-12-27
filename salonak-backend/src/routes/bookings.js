import express from 'express';
import {
  getAllBookings,
  getBooking,
  createBooking,
  updateBooking,
  deleteBooking,
  exportBookings,
  getBookingStats,
  createAdminBooking,
  getRecentBookings
} from '../controllers/bookingController.js';
import { bookingLimiter, adminLimiter } from '../middleware/rateLimiter.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/', bookingLimiter, createBooking);

// Protected admin routes (بيانات العملاء ما تتقريش من غير تسجيل دخول)
router.get('/stats/overview', protect, getBookingStats);
router.get('/recent', protect, getRecentBookings);
router.get('/', protect, getAllBookings);
router.post('/admin', protect, adminLimiter, createAdminBooking);
router.get('/export/excel', protect, adminLimiter, exportBookings);
router.get('/:id', protect, getBooking);
router.put('/:id', protect, adminLimiter, updateBooking);
router.delete('/:id', protect, adminLimiter, deleteBooking);

export default router;
