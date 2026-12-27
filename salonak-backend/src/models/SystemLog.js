import mongoose from 'mongoose';

const systemLogSchema = new mongoose.Schema({
  sourceLogId: {
    type: String,
    required: true,
    index: true,
  },
  timestamp: {
    type: Date,
    required: true,
    index: true,
  },
  level: {
    type: String,
    enum: ['info', 'warning', 'error', 'security'],
    default: 'info',
    index: true,
  },
  status: {
    type: String,
    enum: ['success', 'failed'],
    default: 'success',
    index: true,
  },
  action: {
    type: String,
    required: true,
    index: true,
  },
  entityType: {
    type: String,
    index: true,
  },
  entityId: String,
  summary: String,
  actorId: {
    type: String,
    index: true,
  },
  actorName: String,
  actorRole: String,
  beforeData: mongoose.Schema.Types.Mixed,
  afterData: mongoose.Schema.Types.Mixed,
  metadata: mongoose.Schema.Types.Mixed,
  errorMessage: String,
  deviceName: {
    type: String,
    index: true,
  },
  desktopCreatedAt: Date,
  receivedAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
}, {
  timestamps: true,
  strict: true,
});

systemLogSchema.index({ sourceLogId: 1, deviceName: 1 }, { unique: true });
systemLogSchema.index({ action: 1, timestamp: -1 });
systemLogSchema.index({ actorId: 1, timestamp: -1 });
systemLogSchema.index({ entityType: 1, entityId: 1 });

const SystemLog = mongoose.model('SystemLog', systemLogSchema);

export default SystemLog;
