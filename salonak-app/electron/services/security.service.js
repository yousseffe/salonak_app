import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import HardwareIdService from '../services/hardware-id.service.js';
import { checkCloudAccess, loadCloudConfig, CLOUD_CONFIG_PATH } from './cloudLicense.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// مسار ملف الأمان
// في مرحلة التطوير، نريد التعديل على الملف المصدري مباشرة
const CONFIG_PATH = path.join(__dirname, '../config/security.json');

class SecurityService {
  
  /**
   * قراءة التكوين الحالي
   */
  static getConfig() {
    try {
      if (fs.existsSync(CONFIG_PATH)) {
        const data = fs.readFileSync(CONFIG_PATH, 'utf8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('Failed to read security config:', error);
    }
    return { allowedHardwareId: null };
  }

  /**
   * حفظ تكوين جديد (يعمل في وضع التطوير فقط لتجهيز البناء)
   */
  static saveConfig(hardwareId, clientName) {
    try {
      const config = {
        allowedHardwareId: hardwareId,
        clientName: clientName,
        savedAt: new Date().toISOString()
      };
      
      // كتابة الملف
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
      
      console.log('✅ Security config saved successfully to:', CONFIG_PATH);
      return { success: true };
    } catch (error) {
      console.error('Failed to save security config:', error);
      return { success: false, error: error.message };
    }
  }

  /** true عندما تكون الحماية من السيرفر (يوجد cloud.json) */
  static isCloudManaged() {
    return fs.existsSync(CLOUD_CONFIG_PATH);
  }

  /** حماية السيرفر لو متظبطة، وإلا القفل المحلي */
  static async verify(cacheDir) {
    if (!this.isCloudManaged()) return this.checkAccess();

    const currentHwid = HardwareIdService.getHardwareId();
    try {
      return await checkCloudAccess({
        config: loadCloudConfig(),
        hardwareId: currentHwid,
        cacheFile: path.join(cacheDir, 'device-license.json')
      });
    } catch (error) {
      console.error('Invalid cloud.json:', error.message);
      return { status: 'DENIED', currentHwid, message: 'ملف إعدادات السيرفر تالف. تواصل مع الدعم الفني.' };
    }
  }

  /**
   * التحقق من الصلاحية
   * @returns {object} نتيجة التحقق
   */
  static checkAccess() {
    const currentHwid = HardwareIdService.getHardwareId();
    const config = this.getConfig();

    // 1. إذا لم يتم تحديد جهاز مسموح به بعد
    if (!config.allowedHardwareId) {
      return {
        status: 'SETUP_REQUIRED', // نحتاج لضبط الإعدادات
        currentHwid: currentHwid
      };
    }

    // 2. مقارنة الجهاز الحالي بالجهاز المسموح به
    if (config.allowedHardwareId === currentHwid) {
      return {
        status: 'ALLOWED', // مسموح
        clientName: config.clientName
      };
    } else {
      return {
        status: 'DENIED', // مرفوض - جهاز مختلف
        currentHwid: currentHwid,
        allowedHwid: config.allowedHardwareId,
        clientName: config.clientName
      };
    }
  }
}

export default SecurityService;
