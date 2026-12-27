import { Analytics, VisitorLog } from '../models/Analytics.js';
import Service from '../models/Service.js';
import Booking from '../models/Booking.js';
import { asyncHandler } from '../middleware/errorHandler.js';

/**
 * @desc    Get dashboard overview statistics
 * @route   GET /api/analytics/dashboard
 * @access  Admin
 */
export const getDashboardStats = asyncHandler(async (req, res) => {
  const { days = 30 } = req.query;
  
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));
  startDate.setHours(0, 0, 0, 0);
  
  // Get aggregated data
  const [
    totalServices,
    activeServices,
    totalBookings,
    recentBookings,
    analytics,
    topServices
  ] = await Promise.all([
    Service.countDocuments(),
    Service.countDocuments({ isActive: true }),
    Booking.countDocuments(),
    Booking.countDocuments({ createdAt: { $gte: startDate } }),
    Analytics.aggregate([
      { $match: { date: { $gte: startDate } } },
      {
        $group: {
          _id: null,
          totalViews: { $sum: '$pageViews' },
          totalUniqueVisitors: { $sum: '$uniqueVisitors' },
          totalBookings: { $sum: '$bookings' },
          mobile: { $sum: '$platforms.mobile' },
          tablet: { $sum: '$platforms.tablet' },
          desktop: { $sum: '$platforms.desktop' },
          direct: { $sum: '$sources.direct' },
          social: { $sum: '$sources.social' },
          search: { $sum: '$sources.search' },
          referral: { $sum: '$sources.referral' }
        }
      }
    ]),
    Service.find({ isActive: true })
      .sort({ bookingCount: -1, viewCount: -1 })
      .limit(5)
      .select('title slug viewCount bookingCount')
      .lean()
  ]);
  
  const analyticsData = analytics[0] || {
    totalViews: 0,
    totalUniqueVisitors: 0,
    totalBookings: 0,
    mobile: 0,
    tablet: 0,
    desktop: 0,
    direct: 0,
    social: 0,
    search: 0,
    referral: 0
  };
  
  // Calculate conversion rate
  const conversionRate = analyticsData.totalViews > 0
    ? ((analyticsData.totalBookings / analyticsData.totalViews) * 100).toFixed(2)
    : 0;
  
  res.json({
    success: true,
    data: {
      overview: {
        totalServices,
        activeServices,
        totalBookings,
        recentBookings,
        totalViews: analyticsData.totalViews,
        uniqueVisitors: analyticsData.totalUniqueVisitors,
        conversionRate: `${conversionRate}%`
      },
      platforms: {
        mobile: analyticsData.mobile,
        tablet: analyticsData.tablet,
        desktop: analyticsData.desktop
      },
      sources: {
        direct: analyticsData.direct,
        social: analyticsData.social,
        search: analyticsData.search,
        referral: analyticsData.referral
      },
      topServices
    }
  });
});

/**
 * @desc    Get analytics for a specific service
 * @route   GET /api/analytics/service/:serviceId
 * @access  Admin
 */
export const getServiceAnalytics = asyncHandler(async (req, res) => {
  const { serviceId } = req.params;
  const { days = 30 } = req.query;
  
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));
  startDate.setHours(0, 0, 0, 0);
  
  const service = await Service.findById(serviceId);
  
  if (!service) {
    return res.status(404).json({
      success: false,
      message: 'Service not found'
    });
  }
  
  const [analytics, bookings] = await Promise.all([
    Analytics.find({
      serviceId,
      date: { $gte: startDate }
    }).sort({ date: 1 }),
    Booking.countDocuments({
      serviceId,
      createdAt: { $gte: startDate }
    })
  ]);
  
  // Aggregate totals
  const totals = analytics.reduce((acc, day) => {
    acc.pageViews += day.pageViews;
    acc.uniqueVisitors += day.uniqueVisitors;
    acc.bookings += day.bookings;
    acc.mobile += day.platforms.mobile;
    acc.tablet += day.platforms.tablet;
    acc.desktop += day.platforms.desktop;
    return acc;
  }, {
    pageViews: 0,
    uniqueVisitors: 0,
    bookings: 0,
    mobile: 0,
    tablet: 0,
    desktop: 0
  });
  
  res.json({
    success: true,
    data: {
      service: {
        id: service._id,
        title: service.title,
        slug: service.slug
      },
      totals,
      timeline: analytics,
      conversionRate: totals.pageViews > 0
        ? ((totals.bookings / totals.pageViews) * 100).toFixed(2) + '%'
        : '0%'
    }
  });
});

/**
 * @desc    Get analytics timeline (daily breakdown)
 * @route   GET /api/analytics/timeline
 * @access  Admin
 */
export const getAnalyticsTimeline = asyncHandler(async (req, res) => {
  const { days = 30, serviceId } = req.query;
  
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));
  startDate.setHours(0, 0, 0, 0);
  
  const filter = { date: { $gte: startDate } };
  if (serviceId) filter.serviceId = serviceId;
  
  const timeline = await Analytics.aggregate([
    { $match: filter },
    {
      $group: {
        _id: '$date',
        pageViews: { $sum: '$pageViews' },
        uniqueVisitors: { $sum: '$uniqueVisitors' },
        bookings: { $sum: '$bookings' }
      }
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        date: '$_id',
        pageViews: 1,
        uniqueVisitors: 1,
        bookings: 1
      }
    }
  ]);
  
  res.json({
    success: true,
    count: timeline.length,
    data: timeline
  });
});

/**
 * @desc    Get platform distribution
 * @route   GET /api/analytics/platforms
 * @access  Admin
 */
export const getPlatformStats = asyncHandler(async (req, res) => {
  const { days = 30 } = req.query;
  
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));
  startDate.setHours(0, 0, 0, 0);
  
  const stats = await Analytics.aggregate([
    { $match: { date: { $gte: startDate } } },
    {
      $group: {
        _id: null,
        mobile: { $sum: '$platforms.mobile' },
        tablet: { $sum: '$platforms.tablet' },
        desktop: { $sum: '$platforms.desktop' },
        unknown: { $sum: '$platforms.unknown' }
      }
    }
  ]);
  
  const data = stats[0] || { mobile: 0, tablet: 0, desktop: 0, unknown: 0 };
  const total = data.mobile + data.tablet + data.desktop + data.unknown;
  
  res.json({
    success: true,
    data: {
      ...data,
      total,
      percentages: {
        mobile: total > 0 ? ((data.mobile / total) * 100).toFixed(2) + '%' : '0%',
        tablet: total > 0 ? ((data.tablet / total) * 100).toFixed(2) + '%' : '0%',
        desktop: total > 0 ? ((data.desktop / total) * 100).toFixed(2) + '%' : '0%',
        unknown: total > 0 ? ((data.unknown / total) * 100).toFixed(2) + '%' : '0%'
      }
    }
  });
});

/**
 * @desc    Get traffic sources
 * @route   GET /api/analytics/sources
 * @access  Admin
 */
export const getTrafficSources = asyncHandler(async (req, res) => {
  const { days = 30 } = req.query;
  
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));
  startDate.setHours(0, 0, 0, 0);
  
  const stats = await Analytics.aggregate([
    { $match: { date: { $gte: startDate } } },
    {
      $group: {
        _id: null,
        direct: { $sum: '$sources.direct' },
        social: { $sum: '$sources.social' },
        search: { $sum: '$sources.search' },
        referral: { $sum: '$sources.referral' },
        other: { $sum: '$sources.other' }
      }
    }
  ]);
  
  const data = stats[0] || { direct: 0, social: 0, search: 0, referral: 0, other: 0 };
  const total = data.direct + data.social + data.search + data.referral + data.other;
  
  res.json({
    success: true,
    data: {
      ...data,
      total,
      percentages: {
        direct: total > 0 ? ((data.direct / total) * 100).toFixed(2) + '%' : '0%',
        social: total > 0 ? ((data.social / total) * 100).toFixed(2) + '%' : '0%',
        search: total > 0 ? ((data.search / total) * 100).toFixed(2) + '%' : '0%',
        referral: total > 0 ? ((data.referral / total) * 100).toFixed(2) + '%' : '0%',
        other: total > 0 ? ((data.other / total) * 100).toFixed(2) + '%' : '0%'
      }
    }
  });
});

export default {
  getDashboardStats,
  getServiceAnalytics,
  getAnalyticsTimeline,
  getPlatformStats,
  getTrafficSources
};
