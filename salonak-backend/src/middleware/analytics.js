import crypto from 'crypto';
import mongoose from 'mongoose';
import { Analytics, VisitorLog } from '../models/Analytics.js';
import Service from '../models/Service.js';

/**
 * Detect source from UTM parameters (takes priority over referrer)
 */
const detectSourceFromUTM = (utmSource) => {
  if (!utmSource) return null;
  
  const src = utmSource.toLowerCase().trim();
  
  // Social media platforms
  if (['instagram', 'facebook', 'tiktok', 'twitter', 'x', 'snapchat', 'linkedin', 'pinterest', 'youtube', 'whatsapp', 'telegram'].includes(src)) {
    return 'social';
  }
  
  // Search engines
  if (['google', 'bing', 'yahoo', 'duckduckgo', 'baidu'].includes(src)) {
    return 'search';
  }
  
  // Referral
  if (['referral', 'partner', 'affiliate', 'email', 'newsletter'].includes(src)) {
    return 'referral';
  }
  
  // Direct
  if (['direct', 'qr', 'qrcode', 'print'].includes(src)) {
    return 'direct';
  }
  
  return 'other';
};

/**
 * Analytics tracking middleware
 * Tracks page views, visitor info, and UTM campaign data
 */
export const trackVisit = async (req, res, next) => {
  try {
    // Extract the raw param (could be an ObjectId OR a slug string)
    const idOrSlug = req.params.idOrSlug || req.params.serviceId || req.params.slug;
    
    // Resolve to actual ObjectId: if it's already a valid ObjectId use it, otherwise look up by slug
    let serviceId;
    if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
      serviceId = idOrSlug;
    } else {
      // It's a slug — look up the service to get the real _id
      const service = await Service.findOne({ slug: idOrSlug }).select('_id').lean();
      serviceId = service?._id;
    }
    
    if (!serviceId) {
      // Service not found, skip analytics but don't block request
      return next();
    }
    const userAgent = req.get('user-agent') || '';
    const referrer = req.get('referer') || req.get('referrer') || '';
    const ip = req.ip || req.connection.remoteAddress;
    
    // Extract UTM parameters from query string
    const utmSource = req.query.utm_source || '';
    const utmMedium = req.query.utm_medium || '';
    const utmCampaign = req.query.utm_campaign || '';
    
    // Create visitor fingerprint (hashed for privacy)
    const visitorId = crypto
      .createHash('sha256')
      .update(ip + userAgent)
      .digest('hex');
    
    // Detect platform
    const platform = VisitorLog.detectPlatform(userAgent);
    
    // Detect source: UTM takes priority over referrer
    const source = detectSourceFromUTM(utmSource) || VisitorLog.detectSource(referrer);
    
    // Get today's date (start of day)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Run analytics in background (don't block request)
    setImmediate(async () => {
      try {
        // Check if visitor already visited today (for unique visitors count)
        const existingLog = await VisitorLog.findOne({
          visitorId,
          serviceId,
          createdAt: { $gte: today }
        });
        
        const isUniqueVisitor = !existingLog;
        
        // Log the visit (will auto-delete after 30 days)
        await VisitorLog.create({
          serviceId,
          visitorId,
          platform,
          source,
          referrer,
          userAgent,
          utmSource: utmSource || undefined,
          utmMedium: utmMedium || undefined,
          utmCampaign: utmCampaign || undefined
        });
        
        // Update aggregated analytics
        await Analytics.findOneAndUpdate(
          { date: today, serviceId },
          {
            $inc: {
              pageViews: 1,
              uniqueVisitors: isUniqueVisitor ? 1 : 0,
              [`platforms.${platform}`]: 1,
              [`sources.${source}`]: 1
            }
          },
          { upsert: true, new: true }
        );
        
      } catch (error) {
        console.error('Analytics tracking error:', error);
        // Don't throw - analytics shouldn't break the app
      }
    });
    
    next();
  } catch (error) {
    // Don't block request if analytics fails
    console.error('Analytics middleware error:', error);
    next();
  }
};

/**
 * Track booking conversion
 */
export const trackBooking = async (serviceId) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    await Analytics.findOneAndUpdate(
      { date: today, serviceId },
      { $inc: { bookings: 1 } },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error('Booking tracking error:', error);
  }
};

export default {
  trackVisit,
  trackBooking
};
