import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema({
  // Business Information
  businessName: {
    type: String,
    required: true,
    default: 'Salonak',
    trim: true
  },
  businessNameAr: {
    type: String,
    default: 'صالونك',
    trim: true
  },
  
  // Contact Information
  phone: {
    type: String,
    required: true,
    default: '+20 123 456 7890',
    trim: true
  },
  email: {
    type: String,
    default: 'info@example.com',
    trim: true,
    lowercase: true
  },
  
  // Location Information
  address: {
    type: String,
    required: true,
    default: 'Cairo, Egypt',
    trim: true
  },
  addressAr: {
    type: String,
    default: 'القاهرة، مصر',
    trim: true
  },
  locationLink: {
    type: String,
    default: 'https://maps.google.com',
    trim: true
  },
  
  // Social Media
  facebook: {
    type: String,
    default: '',
    trim: true
  },
  instagram: {
    type: String,
    default: '',
    trim: true
  },
  whatsapp: {
    type: String,
    default: '',
    trim: true
  },
  
  // Business Hours
  workingHours: {
    type: String,
    default: '9:00 AM - 9:00 PM',
    trim: true
  },
  workingHoursAr: {
    type: String,
    default: '9:00 صباحاً - 9:00 مساءً',
    trim: true
  },
  
  // Logo URL (if stored in cloud)
  logoUrl: {
    type: String,
    default: '/image.png',
    trim: true
  },
  
  // Singleton pattern - only one settings document
  singleton: {
    type: Boolean,
    default: true,
    unique: true
  }
}, {
  timestamps: true
});

// Ensure only one settings document exists
settingsSchema.pre('save', async function(next) {
  if (this.isNew) {
    const count = await mongoose.model('Settings').countDocuments();
    if (count > 0) {
      throw new Error('Settings document already exists. Use update instead.');
    }
  }
  next();
});

const Settings = mongoose.model('Settings', settingsSchema);

export default Settings;
