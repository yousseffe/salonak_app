import SystemLog from '../models/SystemLog.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeLog = (raw) => {
  const sourceLogId = raw.sourceLogId || raw.id;
  if (!sourceLogId) {
    throw new Error('Log source id is required');
  }
  if (!raw.action) {
    throw new Error(`Log ${sourceLogId} action is required`);
  }

  return {
    sourceLogId,
    timestamp: raw.timestamp ? new Date(raw.timestamp) : new Date(),
    level: raw.level || 'info',
    status: raw.status || 'success',
    action: raw.action,
    entityType: raw.entityType || null,
    entityId: raw.entityId || null,
    summary: raw.summary || null,
    actorId: raw.actorId || null,
    actorName: raw.actorName || null,
    actorRole: raw.actorRole || null,
    beforeData: raw.beforeData || null,
    afterData: raw.afterData || null,
    metadata: raw.metadata || null,
    errorMessage: raw.errorMessage || null,
    deviceName: raw.deviceName || 'unknown-device',
    desktopCreatedAt: raw.createdAt ? new Date(raw.createdAt) : null,
    receivedAt: new Date(),
  };
};

/**
 * @desc    Sync desktop system logs
 * @route   POST /api/system-logs/sync
 * @access  Desktop/Admin
 */
export const syncSystemLogs = asyncHandler(async (req, res) => {
  const payload = Array.isArray(req.body) ? req.body : (req.body.logs || [req.body]);
  let logs;

  try {
    logs = payload.filter(Boolean).map(normalizeLog);
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (logs.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No logs provided',
    });
  }

  const operations = logs.map((log) => ({
    updateOne: {
      filter: {
        sourceLogId: log.sourceLogId,
        deviceName: log.deviceName,
      },
      update: {
        $set: log,
        $setOnInsert: { createdAt: new Date() },
      },
      upsert: true,
    },
  }));

  const result = await SystemLog.bulkWrite(operations, { ordered: false });

  res.status(201).json({
    success: true,
    message: 'System logs synced successfully',
    data: {
      received: logs.length,
      inserted: result.upsertedCount || 0,
      updated: result.modifiedCount || 0,
      matched: result.matchedCount || 0,
    },
  });
});

/**
 * @desc    List synced system logs
 * @route   GET /api/system-logs
 * @access  Admin
 */
export const getSystemLogs = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 100,
    level,
    status,
    action,
    entityType,
    actorId,
    deviceName,
    startDate,
    endDate,
  } = req.query;

  const filter = {};
  if (level) filter.level = level;
  if (status) filter.status = status;
  if (entityType) filter.entityType = entityType;
  if (actorId) filter.actorId = actorId;
  if (deviceName) filter.deviceName = deviceName;
  if (action) filter.action = new RegExp(escapeRegex(action), 'i');
  if (startDate || endDate) {
    filter.timestamp = {};
    if (startDate) filter.timestamp.$gte = new Date(startDate);
    if (endDate) filter.timestamp.$lte = new Date(endDate);
  }

  const safeLimit = Math.min(parseInt(limit, 10) || 100, 500);
  const skip = (Math.max(parseInt(page, 10) || 1, 1) - 1) * safeLimit;

  const [logs, total] = await Promise.all([
    SystemLog.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    SystemLog.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: logs.length,
    total,
    page: parseInt(page, 10) || 1,
    pages: Math.ceil(total / safeLimit),
    data: logs,
  });
});

/**
 * @desc    Get system log stats
 * @route   GET /api/system-logs/stats
 * @access  Admin
 */
export const getSystemLogStats = asyncHandler(async (req, res) => {
  const [total, byLevel, byStatus, byAction] = await Promise.all([
    SystemLog.countDocuments(),
    SystemLog.aggregate([{ $group: { _id: '$level', count: { $sum: 1 } } }]),
    SystemLog.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    SystemLog.aggregate([
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      total,
      byLevel,
      byStatus,
      topActions: byAction,
    },
  });
});
