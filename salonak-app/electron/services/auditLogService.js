import { Op } from 'sequelize';
import { SystemLog } from '../models/SystemLog.js';
import { User } from '../models/User.js';

const DEFAULT_SYSTEM_LOG_SYNC_URL = ''; // set SYSTEM_LOG_SYNC_URL to enable
const DEFAULT_DESKTOP_API_KEY = '';

const SENSITIVE_KEYS = new Set([
  'password',
  'smtpPassword',
  'token',
  'accessToken',
  'refreshToken',
  'resetToken',
  'resetOTP',
]);

function sanitize(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 6) return '[MaxDepth]';
  if (Array.isArray(value)) return value.map((item) => sanitize(item, depth + 1));
  if (typeof value !== 'object') return value;

  const result = {};
  for (const [key, val] of Object.entries(value)) {
    result[key] = SENSITIVE_KEYS.has(key) ? '[REDACTED]' : sanitize(val, depth + 1);
  }
  return result;
}

class AuditLogService {
  constructor() {
    this.syncTimer = null;
  }

  async resolveActor(meta = {}) {
    const actorId = meta?.actorId || meta?.userId || null;
    if (!actorId) return { actorId: null, actorName: null, actorRole: null };

    try {
      const user = await User.findByPk(actorId, { raw: true });
      return {
        actorId,
        actorName: user?.name || meta.actorName || null,
        actorRole: user?.role || meta.actorRole || null,
      };
    } catch {
      return {
        actorId,
        actorName: meta.actorName || null,
        actorRole: meta.actorRole || null,
      };
    }
  }

  async log(entry = {}) {
    try {
      const actor = await this.resolveActor(entry.actor || entry.auditMeta || {});
      const log = await SystemLog.create({
        timestamp: entry.timestamp || new Date(),
        level: entry.level || 'info',
        status: entry.status || 'success',
        action: entry.action,
        entityType: entry.entityType || null,
        entityId: entry.entityId || null,
        summary: entry.summary || null,
        ...actor,
        beforeData: sanitize(entry.beforeData),
        afterData: sanitize(entry.afterData),
        metadata: sanitize(entry.metadata),
        errorMessage: entry.errorMessage || null,
        syncStatus: entry.syncStatus || 'pending',
      });
      this.scheduleSync();
      return log.get({ plain: true });
    } catch (error) {
      console.error('[AuditLog] Failed to write log:', error);
      return null;
    }
  }

  scheduleSync() {
    const endpoint = process.env.SYSTEM_LOG_SYNC_URL || DEFAULT_SYSTEM_LOG_SYNC_URL;
    if (!endpoint || this.syncTimer) return;
    this.syncTimer = setTimeout(async () => {
      this.syncTimer = null;
      try {
        await this.syncPending(endpoint);
      } catch (error) {
        console.error('[AuditLog] Background sync failed:', error.message);
      }
    }, 5000);
  }

  async getAll(filters = {}) {
    const where = {};
    const limit = Math.min(Number(filters.limit) || 100, 500);
    const offset = Number(filters.offset) || 0;

    if (filters.level) where.level = filters.level;
    if (filters.status) where.status = filters.status;
    if (filters.syncStatus) where.syncStatus = filters.syncStatus;
    if (filters.action) where.action = { [Op.like]: `%${filters.action}%` };
    if (filters.entityType) where.entityType = filters.entityType;
    if (filters.actorId) where.actorId = filters.actorId;
    if (filters.startDate || filters.endDate) {
      where.timestamp = {};
      if (filters.startDate) where.timestamp[Op.gte] = new Date(filters.startDate);
      if (filters.endDate) where.timestamp[Op.lt] = new Date(filters.endDate);
    }

    const rows = await SystemLog.findAll({
      where,
      order: [['timestamp', 'DESC']],
      limit,
      offset,
      raw: true,
    });
    const total = await SystemLog.count({ where });
    return { rows, total };
  }

  async syncPending(endpoint = process.env.SYSTEM_LOG_SYNC_URL || DEFAULT_SYSTEM_LOG_SYNC_URL) {
    if (!endpoint) return { success: true, total: 0, synced: 0, failed: 0 };
    if (!endpoint) {
      return { success: false, skipped: true, message: 'SYSTEM_LOG_SYNC_URL is not configured' };
    }

    const pending = await SystemLog.findAll({
      where: { syncStatus: { [Op.in]: ['pending', 'failed'] } },
      order: [['timestamp', 'ASC']],
      limit: 200,
    });

    if (pending.length === 0) {
      return { success: true, total: 0, synced: 0, failed: 0 };
    }

    const headers = { 'Content-Type': 'application/json' };
    const apiKey = process.env.SYSTEM_LOG_SYNC_API_KEY || process.env.VITE_BOOKING_API_KEY || DEFAULT_DESKTOP_API_KEY;
    if (apiKey) {
      headers['X-API-Key'] = apiKey;
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          logs: pending.map((row) => row.get({ plain: true })),
        }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      await Promise.all(pending.map((row) => row.update({
        syncStatus: 'synced',
        syncedAt: new Date(),
        syncAttempts: row.syncAttempts + 1,
        errorMessage: null,
      })));

      if (pending.length === 200) this.scheduleSync();
      return { success: true, total: pending.length, synced: pending.length, failed: 0 };
    } catch (error) {
      await Promise.all(pending.map((row) => row.update({
        syncStatus: 'failed',
        syncAttempts: row.syncAttempts + 1,
        errorMessage: error.message,
      })));

      return { success: false, total: pending.length, synced: 0, failed: pending.length };
    }
  }
}

export const auditLogService = new AuditLogService();
export default auditLogService;
