import Store from 'electron-store';
import HardwareIdService from './hardware-id.service.js';
import LICENSE_CONFIG from '../config/license.config.js';

/**
 * License Activation Service
 * إدارة تفعيل البرنامج والتحقق من الترخيص
 */
class LicenseService {
  constructor() {
    // تخزين معلومات الترخيص بشكل مشفر
    this.store = new Store({
      name: LICENSE_CONFIG.STORE_NAME,
      encryptionKey: LICENSE_CONFIG.ENCRYPTION_KEY
    });
  }

  /**
   * التحقق من تفعيل البرنامج
   * @returns {object} حالة التفعيل
   */
  checkActivation() {
    try {
      const currentHardwareId = HardwareIdService.getHardwareId();
      const storedLicense = this.store.get('license');
      const activationDate = this.store.get('activationDate');
      const isActivated = this.store.get('isActivated', false);

      // إذا لم يكن هناك ترخيص مخزن
      if (!storedLicense || !isActivated) {
        return {
          isValid: false,
          reason: 'NOT_ACTIVATED',
          message: 'البرنامج غير مفعل. يرجى الاتصال بالمطور للحصول على مفتاح التفعيل.',
          currentHardwareId: currentHardwareId,
          systemInfo: HardwareIdService.getSystemInfo()
        };
      }

      // فك تشفير License Key
      const decryptedHardwareId = HardwareIdService.decryptLicenseKey(storedLicense);

      // التحقق من تطابق Hardware ID
      if (!decryptedHardwareId || decryptedHardwareId !== currentHardwareId) {
        return {
          isValid: false,
          reason: 'HARDWARE_MISMATCH',
          message: 'هذا البرنامج مرخص لجهاز آخر. لا يمكن تشغيله على هذا الجهاز.',
          currentHardwareId: currentHardwareId,
          expectedHardwareId: decryptedHardwareId,
          activationDate: activationDate
        };
      }

      // التفعيل صحيح
      return {
        isValid: true,
        reason: 'ACTIVATED',
        message: 'البرنامج مفعل بنجاح',
        activationDate: activationDate,
        hardwareId: currentHardwareId
      };
    } catch (error) {
      console.error('Error checking activation:', error);
      return {
        isValid: false,
        reason: 'ERROR',
        message: 'حدث خطأ أثناء التحقق من التفعيل',
        error: error.message
      };
    }
  }

  /**
   * تفعيل البرنامج باستخدام License Key
   * @param {string} licenseKey - مفتاح الترخيص
   * @returns {object} نتيجة التفعيل
   */
  activate(licenseKey) {
    try {
      const currentHardwareId = HardwareIdService.getHardwareId();
      const decryptedHardwareId = HardwareIdService.decryptLicenseKey(licenseKey);

      // التحقق من صحة المفتاح
      if (!decryptedHardwareId) {
        return {
          success: false,
          message: 'مفتاح الترخيص غير صحيح'
        };
      }

      // التحقق من تطابق Hardware ID
      if (decryptedHardwareId !== currentHardwareId) {
        return {
          success: false,
          message: 'مفتاح الترخيص غير صالح لهذا الجهاز',
          currentHardwareId: currentHardwareId,
          expectedHardwareId: decryptedHardwareId
        };
      }

      // حفظ الترخيص
      this.store.set('license', licenseKey);
      this.store.set('isActivated', true);
      this.store.set('activationDate', new Date().toISOString());
      this.store.set('hardwareId', currentHardwareId);

      return {
        success: true,
        message: 'تم تفعيل البرنامج بنجاح',
        activationDate: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error activating license:', error);
      return {
        success: false,
        message: 'حدث خطأ أثناء التفعيل',
        error: error.message
      };
    }
  }

  /**
   * إلغاء تفعيل البرنامج (للاستخدام الإداري فقط)
   * @param {string} adminPassword - كلمة مرور المسؤول
   * @returns {object} نتيجة إلغاء التفعيل
   */
  deactivate(adminPassword) {
    if (adminPassword !== LICENSE_CONFIG.ADMIN_PASSWORD) {
      return {
        success: false,
        message: 'كلمة مرور المسؤول غير صحيحة'
      };
    }

    this.store.clear();
    return {
      success: true,
      message: 'تم إلغاء التفعيل بنجاح'
    };
  }

  /**
   * الحصول على Hardware ID الحالي (للمطور لإنشاء License Key)
   * @returns {string} Hardware ID
   */
  getCurrentHardwareId() {
    return HardwareIdService.getHardwareId();
  }

  /**
   * إنشاء License Key للجهاز الحالي (للمطور فقط)
   * @returns {string} License Key
   */
  generateLicenseKeyForCurrentDevice() {
    const hardwareId = HardwareIdService.getHardwareId();
    return HardwareIdService.generateLicenseKey(hardwareId);
  }

  /**
   * الحصول على معلومات الترخيص الحالية
   * @returns {object} معلومات الترخيص
   */
  getLicenseInfo() {
    return {
      isActivated: this.store.get('isActivated', false),
      activationDate: this.store.get('activationDate'),
      hardwareId: this.store.get('hardwareId'),
      systemInfo: HardwareIdService.getSystemInfo()
    };
  }

  /**
   * التحقق من صلاحية License Key دون تفعيل
   * @param {string} licenseKey - مفتاح الترخيص
   * @returns {object} نتيجة التحقق
   */
  validateLicenseKey(licenseKey) {
    try {
      const currentHardwareId = HardwareIdService.getHardwareId();
      const decryptedHardwareId = HardwareIdService.decryptLicenseKey(licenseKey);

      if (!decryptedHardwareId) {
        return {
          isValid: false,
          message: 'مفتاح الترخيص غير صحيح'
        };
      }

      if (decryptedHardwareId !== currentHardwareId) {
        return {
          isValid: false,
          message: 'مفتاح الترخيص غير صالح لهذا الجهاز'
        };
      }

      return {
        isValid: true,
        message: 'مفتاح الترخيص صحيح'
      };
    } catch (error) {
      return {
        isValid: false,
        message: 'خطأ في التحقق من المفتاح',
        error: error.message
      };
    }
  }
}

export default new LicenseService();
