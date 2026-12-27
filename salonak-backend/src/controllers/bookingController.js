import Booking from '../models/Booking.js';
import Service from '../models/Service.js';
import mongoose from 'mongoose';
import { trackBooking } from '../middleware/analytics.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { exportBookingsToExcel } from '../utils/excelExport.js';

/**
 * @desc    Get all bookings
 * @route   GET /api/bookings
 * @access  Admin
 */
export const getAllBookings = asyncHandler(async (req, res) => {
  const { serviceId, status, startDate, endDate, page = 1, limit = 50 } = req.query;
  
  const filter = {};
  
  if (serviceId) filter.serviceId = serviceId;
  if (status) filter.status = status;
  
  if (startDate || endDate) {
    filter.bookingDate = {};
    if (startDate) filter.bookingDate.$gte = new Date(startDate);
    if (endDate) filter.bookingDate.$lte = new Date(endDate);
  }
  
  const skip = (parseInt(page) - 1) * parseInt(limit);
  
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('serviceId', 'title slug price')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean(),
    Booking.countDocuments(filter)
  ]);
  
  res.json({
    success: true,
    count: bookings.length,
    total,
    page: parseInt(page),
    pages: Math.ceil(total / parseInt(limit)),
    data: bookings
  });
});

/**
 * @desc    Get single booking
 * @route   GET /api/bookings/:id
 * @access  Admin
 */
export const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('serviceId', 'title slug price availableDays');
  
  if (!booking) {
    return res.status(404).json({
      success: false,
      message: 'Booking not found'
    });
  }
  
  res.json({
    success: true,
    data: booking
  });
});

/**
 * @desc    Create new booking
 * @route   POST /api/bookings
 * @access  Public
 */
export const createBooking = asyncHandler(async (req, res) => {
  const { serviceId, phone, bookingDate, customerName, customerEmail, notes } = req.body;

  // Public service pages must always submit the service they belong to.
  if (!serviceId || !mongoose.Types.ObjectId.isValid(serviceId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid service is required'
    });
  }
  
  // Validate service exists
  const service = await Service.findById(serviceId);
  
  if (!service) {
    return res.status(404).json({
      success: false,
      message: 'Service not found'
    });
  }
  
  if (!service.isActive) {
    return res.status(400).json({
      success: false,
      message: 'This service is not currently available for booking'
    });
  }
  
  // Validate booking date is on an available day
  const date = new Date(bookingDate);
  const dayOfWeek = date.getDay();
  
  if (!service.availableDays.includes(dayOfWeek)) {
    return res.status(400).json({
      success: false,
      message: 'Service is not available on this day'
    });
  }
  
  // Check for duplicate booking
  const existingBooking = await Booking.findOne({
    serviceId,
    phone,
    bookingDate: {
      $gte: new Date(date.setHours(0, 0, 0, 0)),
      $lt: new Date(date.setHours(23, 59, 59, 999))
    }
  });
  
  if (existingBooking) {
    return res.status(400).json({
      success: false,
      message: 'You already have a booking for this service on this date'
    });
  }
  
  // Create booking
  const booking = await Booking.create({
    serviceId,
    phone,
    bookingDate,
    customerName,
    customerEmail,
    notes
  });
  
  // Update service booking count
  await service.incrementBookings();
  
  // Track booking in analytics
  await trackBooking(serviceId);
  
  // Populate service data
  await booking.populate('serviceId', 'title slug price');
  
  res.status(201).json({
    success: true,
    message: 'Booking created successfully',
    data: booking
  });
});

/**
 * @desc    Update booking
 * @route   PUT /api/bookings/:id
 * @access  Admin
 */
export const updateBooking = asyncHandler(async (req, res) => {
  const { status, bookingDate, notes, customerName, customerEmail } = req.body;
  
  const booking = await Booking.findById(req.params.id);
  
  if (!booking) {
    return res.status(404).json({
      success: false,
      message: 'Booking not found'
    });
  }
  
  // Update fields
  if (status) booking.status = status;
  if (bookingDate) booking.bookingDate = bookingDate;
  if (notes !== undefined) booking.notes = notes;
  if (customerName) booking.customerName = customerName;
  if (customerEmail) booking.customerEmail = customerEmail;
  
  await booking.save();
  await booking.populate('serviceId', 'title slug price');
  
  res.json({
    success: true,
    message: 'Booking updated successfully',
    data: booking
  });
});

/**
 * @desc    Delete booking
 * @route   DELETE /api/bookings/:id
 * @access  Admin
 */
export const deleteBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  
  if (!booking) {
    return res.status(404).json({
      success: false,
      message: 'Booking not found'
    });
  }
  
  await booking.deleteOne();
  
  res.json({
    success: true,
    message: 'Booking deleted successfully'
  });
});

/**
 * @desc    Export bookings to Excel
 * @route   GET /api/bookings/export/excel
 * @access  Admin
 */
export const exportBookings = asyncHandler(async (req, res) => {
  const buffer = await exportBookingsToExcel();
  
  const filename = `bookings-${new Date().toISOString().split('T')[0]}.xlsx`;
  
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  
  res.send(buffer);
});

/**
 * @desc    Get booking statistics
 * @route   GET /api/bookings/stats/overview
 * @access  Admin
 */
export const getBookingStats = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  
  const filter = {};
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }
  
  const [total, statusCounts, recentBookings] = await Promise.all([
    Booking.countDocuments(filter),
    Booking.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    Booking.find(filter)
      .populate('serviceId', 'title')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean()
  ]);
  
  const stats = {
    total,
    byStatus: statusCounts.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {}),
    recent: recentBookings
  };
  
  res.json({
    success: true,
    data: stats
  });
});

/**
 * @desc    Create booking from admin (desktop app) — skips rate-limit & past-date validation
 * @route   POST /api/bookings/admin
 * @access  Admin (protected)
 */
export const createAdminBooking = asyncHandler(async (req, res) => {
  const { serviceId, phone, bookingDate, customerName, customerEmail, notes, status } = req.body;

  // Service is optional for desktop/manual bookings. If supplied, it must be valid.
  if (serviceId && !mongoose.Types.ObjectId.isValid(serviceId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid service ID'
    });
  }

  const service = serviceId ? await Service.findById(serviceId) : null;

  if (serviceId && !service) {
    return res.status(404).json({
      success: false,
      message: 'Service not found'
    });
  }

  // Create booking — no date-in-the-past check, no available-day check for admin
  const booking = await Booking.create({
    ...(service ? { serviceId: service._id } : {}),
    phone,
    bookingDate,
    customerName,
    customerEmail,
    notes,
    status: status || 'confirmed',
    source: 'desktop'
  });

  // Update service booking count
  if (service) {
    await service.incrementBookings();
    await trackBooking(service._id);
  }

  // Populate service data
  await booking.populate('serviceId', 'title slug price');

  res.status(201).json({
    success: true,
    message: 'Booking created successfully from desktop',
    data: booking
  });
});

/**
 * @desc    Get bookings created after a given timestamp (for polling / notifications)
 * @route   GET /api/bookings/recent?since=ISO_DATE
 * @access  Admin (protected)
 */
export const getRecentBookings = asyncHandler(async (req, res) => {
  const { since } = req.query;

  if (!since) {
    return res.status(400).json({
      success: false,
      message: 'The "since" query parameter is required (ISO date string)'
    });
  }

  const sinceDate = new Date(since);

  const bookings = await Booking.find({ createdAt: { $gt: sinceDate } })
    .populate('serviceId', 'title slug price')
    .sort({ createdAt: -1 })
    .limit(50);

  res.json({
    success: true,
    count: bookings.length,
    data: bookings
  });
});

export default {
  getAllBookings,
  getBooking,
  createBooking,
  updateBooking,
  deleteBooking,
  exportBookings,
  getBookingStats,
  createAdminBooking,
  getRecentBookings
};
