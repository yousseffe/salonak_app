import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Service title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Service description is required'],
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  price: {
    type: Number,
    required: [true, 'Service price is required'],
    min: [0, 'Price cannot be negative']
  },
  images: [{
    url: {
      type: String,
      required: true
    },
    publicId: {
      type: String,
      required: true
    }
  }],
  videoUrl: {
    url: String,
    publicId: String
  },
  availableDays: {
    type: [Number],
    required: true,
    validate: {
      validator: function(days) {
        return days.every(day => day >= 0 && day <= 6);
      },
      message: 'Available days must be between 0 (Sunday) and 6 (Saturday)'
    }
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  // Analytics
  viewCount: {
    type: Number,
    default: 0
  },
  bookingCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index for faster queries
serviceSchema.index({ isActive: 1, bookingCount: -1, viewCount: -1 });
serviceSchema.index({ createdAt: -1 });

// Virtual for bookings
serviceSchema.virtual('bookings', {
  ref: 'Booking',
  localField: '_id',
  foreignField: 'serviceId'
});

// Method to increment view count
serviceSchema.methods.incrementViews = async function() {
  this.viewCount += 1;
  await this.save();
};

// Method to increment booking count
serviceSchema.methods.incrementBookings = async function() {
  this.bookingCount += 1;
  await this.save();
};

const Service = mongoose.model('Service', serviceSchema);

export default Service;
