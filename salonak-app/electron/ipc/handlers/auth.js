import { ipcMain } from 'electron';
import { successResponse } from '../utils/responseFormatter.js';
import { handleIPCError, APIError } from '../utils/errorHandler.js';
import { authService } from '../../services/authService.js';
import { auditLogService } from '../../services/auditLogService.js';
import { getAuditMeta, withoutAuditMeta } from '../utils/auditMeta.js';

export function setupAuthHandlers() {
  ipcMain.handle('auth:login', async (event, credentials) => {
    try {
      if (!credentials?.email || !credentials?.password) {
        throw new APIError('Email and password are required', 400);
      }

      const result = await authService.login(credentials.email, credentials.password);
      await auditLogService.log({
        action: 'auth.login',
        entityType: 'user',
        entityId: result.user?.id,
        level: 'security',
        summary: `User logged in ${result.user?.email}`,
        afterData: { user: result.user },
        actor: { actorId: result.user?.id },
      });

      return successResponse(result, 'Login successful');
    } catch (error) {
      await auditLogService.log({
        action: 'auth.login',
        entityType: 'user',
        level: 'security',
        status: 'failed',
        summary: `Failed login for ${credentials?.email || 'unknown'}`,
        metadata: { email: credentials?.email },
        errorMessage: error.message,
      });
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:register', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [data] = withoutAuditMeta(args);
    try {
      if (!data?.email || !data?.password || !data?.name) {
        throw new APIError('Email, password, and name are required', 400);
      }

      const user = await authService.register(data);
      await auditLogService.log({
        action: 'auth.register',
        entityType: 'user',
        entityId: user.id,
        level: 'security',
        summary: `Registered user ${user.email}`,
        afterData: user,
        auditMeta,
      });

      return successResponse(user, 'Registration successful');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:getCurrentUser', async (event, userId) => {
    try {
      if (!userId) {
        throw new APIError('User ID is required', 400);
      }
      const user = await authService.getCurrentUser(userId);

      return successResponse(user, 'User retrieved');
    } catch (error) {
      // Gracefully handle not found user (e.g. invalid session ID)
      if (error.code === 404 || error.message === 'User not found') {
        return successResponse(null, 'User not found');
      }
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:logout', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [userId] = withoutAuditMeta(args);
    try {
      if (!userId) {
        throw new APIError('User ID is required', 400);
      }

      await authService.logout(userId);
      await auditLogService.log({
        action: 'auth.logout',
        entityType: 'user',
        entityId: userId,
        level: 'security',
        summary: `User logged out ${userId}`,
        auditMeta: auditMeta.actorId ? auditMeta : { actorId: userId },
      });

      return successResponse(null, 'Logged out successfully');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:forgotPassword', async (event, email) => {
    try {
      if (!email) {
        throw new APIError('Email is required', 400);
      }

      await authService.forgotPassword(email);

      return successResponse(
        { success: true, message: 'Password reset email sent' },
        'Password reset email sent'
      );
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:verifyOTP', async (event, email, otp) => {
    try {
      if (!email || !otp) {
        throw new APIError('Email and OTP are required', 400);
      }

      const resetToken = await authService.verifyOTP(email, otp);

      return successResponse(
        { success: true, message: 'OTP verified', resetToken },
        'OTP verified'
      );
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:resetPassword', async (event, resetToken, password) => {
    try {
      if (!resetToken || !password) {
        throw new APIError('Reset token and password are required', 400);
      }

      await authService.resetPassword(resetToken, password);

      return successResponse(
        { success: true, message: 'Password reset successful' },
        'Password reset successful'
      );
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:getAllUsers', async () => {
    try {
      const users = await authService.getAllWithRoles();
      return successResponse(users, 'Users retrieved');
    } catch (error) {
      return handleIPCError(error);
    }
  });

  ipcMain.handle('auth:updateUser', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id, data] = withoutAuditMeta(args);
    try {
       const before = await authService.getCurrentUser(id);
       const user = await authService.updateUser(id, data);
       await auditLogService.log({
         action: 'auth.updateUser',
         entityType: 'user',
         entityId: id,
         level: 'security',
         summary: `Updated user ${user.email}`,
         beforeData: before,
         afterData: user,
         auditMeta,
       });
       return successResponse(user, 'User updated successfully');
    } catch (error) {
       return handleIPCError(error);
    }
  });
  
  ipcMain.handle('auth:deleteUser', async (event, ...args) => {
    const auditMeta = getAuditMeta(args);
    const [id] = withoutAuditMeta(args);
    try {
       const before = await authService.getCurrentUser(id);
       await authService.deleteUser(id);
       await auditLogService.log({
         action: 'auth.deleteUser',
         entityType: 'user',
         entityId: id,
         level: 'security',
         summary: `Deleted user ${before?.email || id}`,
         beforeData: before,
         auditMeta,
       });
       return successResponse(null, 'User deleted successfully');
    } catch (error) {
       return handleIPCError(error);
    }
  });
}
