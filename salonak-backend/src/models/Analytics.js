import mongoose from 'mongoose';

// Analytics Schema - Memory efficient aggregated data
const analyticsSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    index: true
  },
  // Service-specific analytics
  serviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    index: true
  },
  // Aggregated metrics
  pageViews: {
    type: Number,
    default: 0
  },
  uniqueVisitors: {
    type: Number,
    default: 0
  },
  bookings: {
    type: Number,
    default: 0
  },
  // Platform breakdown
  platforms: {
    mobile: { type: Number, default: 0 },
    tablet: { type: Number, default: 0 },
    desktop: { type: Number, default: 0 },
    unknown: { type: Number, default: 0 }
  },
  // Traffic sources
  sources: {
    direct: { type: Number, default: 0 },
    social: { type: Number, default: 0 },
    search: { type: Number, default: 0 },
    referral: { type: Number, default: 0 },
    other: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
analyticsSchema.index({ date: 1, serviceId: 1 }, { unique: true });

// Visitor Log Schema - Temporary detailed logs (auto-delete after 30 days)
const visitorLogSchema = new mongoose.Schema({
  serviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    index: true
  },
  // Visitor fingerprint (hashed IP + User Agent)
  visitorId: {
    type: String,
    required: true,
    index: true
  },
  platform: {
    type: String,
    enum: ['mobile', 'tablet', 'desktop', 'unknown'],
    default: 'unknown'
  },
  source: {
    type: String,
    enum: ['direct', 'social', 'search', 'referral', 'other'],
    default: 'direct'
  },
  referrer: {
    type: String,
    default: ''
  },
  userAgent: {
    type: String
  },
  // UTM Campaign Tracking
  utmSource: {
    type: String,
    trim: true
  },
  utmMedium: {
    type: String,
    trim: true
  },
  utmCampaign: {
    type: String,
    trim: true
  },
  // Auto-delete after 30 days
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  }
}, {
  timestamps: true
});

// TTL index to auto-delete old logs (memory efficient)
visitorLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Helper method to detect platform from user agent
visitorLogSchema.statics.detectPlatform = function(userAgent) {
  if (!userAgent) return 'unknown';
  
  const ua = userAgent.toLowerCase();
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet';
  }
  if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
};

// Helper method to detect source from referrer
visitorLogSchema.statics.detectSource = function(referrer) {
  if (!referrer) return 'direct';
  
  const ref = referrer.toLowerCase();
  
  // Social media
  if (/(facebook|twitter|instagram|linkedin|tiktok|snapchat|pinterest|reddit)/.test(ref)) {
    return 'social';
  }
  
  // Search engines
  if (/(google|bing|yahoo|duckduckgo|baidu)/.test(ref)) {
    return 'search';
  }
  
  // Direct or same domain
  if (ref.includes(process.env.FRONTEND_URL || '')) {
    return 'direct';
  }
  
  // Other referrals
  return 'referral';
};

const Analytics = mongoose.model('Analytics', analyticsSchema);
const VisitorLog = mongoose.model('VisitorLog', visitorLogSchema);

export { Analytics, VisitorLog };
