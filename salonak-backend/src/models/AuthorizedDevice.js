import mongoose from 'mongoose';

const authorizedDeviceSchema = new mongoose.Schema({
  hardwareId: {
    type: String,
    required: [true, 'Hardware ID is required'],
    unique: true,
    trim: true,
    index: true
  },
  clientName: {
    type: String,
    required: [true, 'Client name is required'],
    trim: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  notes: {
    type: String,
    default: '',
    trim: true,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  activatedAt: {
    type: Date,
    default: Date.now
  },
  lastSeen: {
    type: Date,
    default: null
  },
  lastCheckIp: {
    type: String,
    default: null
  },
  totalChecks: {
    type: Number,
    default: 0
  },
  deactivatedAt: {
    type: Date,
    default: null
  },
  deactivationReason: {
    type: String,
    default: '',
    trim: true
  }
}, {
  timestamps: true
});

// Update lastSeen on check
authorizedDeviceSchema.methods.recordCheck = async function (ip) {
  this.lastSeen = new Date();
  this.totalChecks += 1;
  if (ip) this.lastCheckIp = ip;
  await this.save({ validateBeforeSave: false });
};

const AuthorizedDevice = mongoose.model('AuthorizedDevice', authorizedDeviceSchema);

export default AuthorizedDevice;
