import { execSync } from 'child_process';
import crypto from 'crypto';
import os from 'os';
import LICENSE_CONFIG from '../config/license.config.js';

/**
 * Hardware ID Service
 * يوفر معرف فريد للجهاز بناءً على معلومات الهاردوير
 */
class HardwareIdService {
  /**
   * الحصول على Hardware ID الفريد للجهاز
   * @returns {string} معرف الجهاز المشفر
   */
  static getHardwareId() {
    try {
      const platform = os.platform();
      let hardwareInfo = '';

      if (platform === 'win32') {
        // Windows: استخدام WMIC للحصول على معلومات الهاردوير
        try {
          // الحصول على Serial Number للوحة الأم
          const motherboardSerial = execSync('wmic baseboard get serialnumber', { encoding: 'utf8' })
            .split('\n')[1]
            .trim();
          
          // الحصول على UUID للنظام
          const systemUUID = execSync('wmic csproduct get uuid', { encoding: 'utf8' })
            .split('\n')[1]
            .trim();
          
          // الحصول على Serial Number للقرص الصلب
          const diskSerial = execSync('wmic diskdrive get serialnumber', { encoding: 'utf8' })
            .split('\n')[1]
            .trim();

          hardwareInfo = `${motherboardSerial}-${systemUUID}-${diskSerial}`;
        } catch (error) {
          console.error('Error getting Windows hardware info:', error);
          // Fallback: استخدام معلومات أساسية
          hardwareInfo = `${os.hostname()}-${os.cpus()[0].model}`;
        }
      } else if (platform === 'darwin') {
        // macOS: استخدام system_profiler
        try {
          const serialNumber = execSync('system_profiler SPHardwareDataType | grep "Serial Number"', { encoding: 'utf8' })
            .split(':')[1]
            .trim();
          hardwareInfo = serialNumber;
        } catch (error) {
          console.error('Error getting macOS hardware info:', error);
          hardwareInfo = `${os.hostname()}-${os.cpus()[0].model}`;
        }
      } else {
        // Linux: استخدام dmidecode أو معلومات أساسية
        try {
          const machineId = execSync('cat /etc/machine-id', { encoding: 'utf8' }).trim();
          hardwareInfo = machineId;
        } catch (error) {
          console.error('Error getting Linux hardware info:', error);
          hardwareInfo = `${os.hostname()}-${os.cpus()[0].model}`;
        }
      }

      // تشفير المعلومات للحصول على Hardware ID ثابت
      const hash = crypto.createHash('sha256');
      hash.update(hardwareInfo);
      return hash.digest('hex');
    } catch (error) {
      console.error('Error generating hardware ID:', error);
      throw new Error('Failed to generate hardware ID');
    }
  }

  /**
   * التحقق من صحة Hardware ID
   * @param {string} storedHash - الهاش المخزن
   * @param {string} currentHardwareId - Hardware ID الحالي
   * @returns {boolean} true إذا كان متطابقاً
   */
  static verifyHardwareId(storedHash, currentHardwareId) {
    return storedHash === currentHardwareId;
  }

  /**
   * إنشاء License Key من Hardware ID
   * @param {string} hardwareId - معرف الجهاز
   * @param {string} secretKey - المفتاح السري للتشفير
   * @returns {string} License Key
   */
  static generateLicenseKey(hardwareId, secretKey = LICENSE_CONFIG.SECRET_KEY) {
    try {
      // اشتقاق مفتاح 32 بايت من المفتاح السري (SHA-256)
      const key = crypto.createHash('sha256').update(secretKey).digest();
      // استخدام IV ثابت للحصول على نفس النتيجة دائماً لنفس الجهاز (16 بايت)
      const iv = key.subarray(0, 16);
      
      const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
      let encrypted = cipher.update(hardwareId, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      // تنسيق License Key بشكل قابل للقراءة
      return this.formatLicenseKey(encrypted);
    } catch (error) {
      console.error('Error generating license key:', error);
      throw error;
    }
  }

  /**
   * فك تشفير License Key
   * @param {string} licenseKey - مفتاح الترخيص
   * @param {string} secretKey - المفتاح السري
   * @returns {string} Hardware ID المفكوك
   */
  static decryptLicenseKey(licenseKey, secretKey = LICENSE_CONFIG.SECRET_KEY) {
    try {
      // إزالة التنسيق
      const encrypted = licenseKey.replace(/-/g, '');
      
      // اشتقاق نفس المفتاح و IV
      const key = crypto.createHash('sha256').update(secretKey).digest();
      const iv = key.subarray(0, 16);
      
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('Error decrypting license key:', error);
      return null;
    }
  }

  /**
   * تنسيق License Key بشكل قابل للقراءة (XXXX-XXXX-XXXX-XXXX)
   * @param {string} key - المفتاح الخام
   * @returns {string} المفتاح المنسق
   */
  static formatLicenseKey(key) {
    // تقسيم المفتاح إلى مجموعات من 4 أحرف
    const groups = [];
    for (let i = 0; i < key.length; i += 4) {
      groups.push(key.substr(i, 4));
    }
    return groups.join('-').toUpperCase();
  }

  /**
   * الحصول على معلومات الجهاز للعرض
   * @returns {object} معلومات الجهاز
   */
  static getSystemInfo() {
    return {
      platform: os.platform(),
      hostname: os.hostname(),
      cpuModel: os.cpus()[0].model,
      totalMemory: Math.round(os.totalmem() / (1024 * 1024 * 1024)) + ' GB',
      architecture: os.arch(),
      osVersion: os.release()
    };
  }
}

export default HardwareIdService;
