import { ipcMain } from 'electron';
import LicenseService from '../services/license.service.js';

/**
 * License IPC Handlers
 * معالجات IPC للتعامل مع التراخيص من Frontend
 */

// التحقق من حالة التفعيل
ipcMain.handle('license:check', async () => {
  try {
    const result = LicenseService.checkActivation();
    console.log('License check result:', result);
    return result;
  } catch (error) {
    console.error('Error in license:check:', error);
    return {
      isValid: false,
      reason: 'ERROR',
      message: 'حدث خطأ أثناء التحقق من التفعيل',
      error: error.message
    };
  }
});

// تفعيل البرنامج
ipcMain.handle('license:activate', async (event, licenseKey) => {
  try {
    const result = LicenseService.activate(licenseKey);
    console.log('License activation result:', result);
    return result;
  } catch (error) {
    console.error('Error in license:activate:', error);
    return {
      success: false,
      message: 'حدث خطأ أثناء التفعيل',
      error: error.message
    };
  }
});

// الحصول على Hardware ID الحالي
ipcMain.handle('license:getHardwareId', async () => {
  try {
    const hardwareId = LicenseService.getCurrentHardwareId();
    console.log('Current Hardware ID:', hardwareId);
    return {
      success: true,
      hardwareId: hardwareId
    };
  } catch (error) {
    console.error('Error in license:getHardwareId:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// إنشاء License Key للجهاز الحالي (للمطور)
ipcMain.handle('license:generateKey', async () => {
  try {
    const licenseKey = LicenseService.generateLicenseKeyForCurrentDevice();
    console.log('Generated License Key:', licenseKey);
    return {
      success: true,
      licenseKey: licenseKey
    };
  } catch (error) {
    console.error('Error in license:generateKey:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// الحصول على معلومات الترخيص
ipcMain.handle('license:getInfo', async () => {
  try {
    const info = LicenseService.getLicenseInfo();
    return {
      success: true,
      info: info
    };
  } catch (error) {
    console.error('Error in license:getInfo:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

// التحقق من صلاحية License Key
ipcMain.handle('license:validate', async (event, licenseKey) => {
  try {
    const result = LicenseService.validateLicenseKey(licenseKey);
    return result;
  } catch (error) {
    console.error('Error in license:validate:', error);
    return {
      isValid: false,
      message: 'حدث خطأ أثناء التحقق',
      error: error.message
    };
  }
});

// إلغاء التفعيل (للمطور)
ipcMain.handle('license:deactivate', async (event, adminPassword) => {
  try {
    const result = LicenseService.deactivate(adminPassword);
    return result;
  } catch (error) {
    console.error('Error in license:deactivate:', error);
    return {
      success: false,
      message: 'حدث خطأ أثناء إلغاء التفعيل',
      error: error.message
    };
  }
});

console.log('License IPC handlers registered');
