import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  serviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    default: null
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    trim: true,
    validate: {
      validator: function(v) {
        // Basic phone validation (adjust regex based on your needs)
        return /^[\d\s\-\+\(\)]+$/.test(v);
      },
      message: 'Please provide a valid phone number'
    }
  },
  bookingDate: {
    type: Date,
    required: [true, 'Booking date is required']
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'pending'
  },
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  // Customer info (optional)
  customerName: {
    type: String,
    trim: true
  },
  customerEmail: {
    type: String,
    trim: true,
    lowercase: true
  },
  // Source of booking — differentiates website vs desktop admin
  source: {
    type: String,
    enum: ['website', 'desktop', 'manual'],
    default: 'website'
  }
}, {
  timestamps: true
});

// Compound index to prevent duplicate bookings
bookingSchema.index({ serviceId: 1, phone: 1, bookingDate: 1 }, { unique: true });

// Index for queries
bookingSchema.index({ serviceId: 1 });
bookingSchema.index({ bookingDate: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ createdAt: -1 });

// Pre-save hook to validate booking date (only for website bookings)
bookingSchema.pre('save', function(next) {
  // Skip past-date validation for admin/desktop bookings
  if (this.source === 'desktop' || this.source === 'manual') {
    return next();
  }

  const bookingDate = new Date(this.bookingDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  if (bookingDate < today) {
    next(new Error('Booking date cannot be in the past'));
  } else {
    next();
  }
});

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;
