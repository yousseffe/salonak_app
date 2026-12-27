/**
 * License System Configuration
 * ملف تكوين نظام الترخيص
 * 
 * ⚠️ مهم جداً: غيّر هذه القيم قبل توزيع البرنامج للعملاء!
 */

export const LICENSE_CONFIG = {
  /**
   * كلمة مرور المسؤول
   * تُستخدم لإلغاء التفعيل والعمليات الإدارية
   * 
   * ⚠️ غيّر هذه القيمة إلى كلمة مرور قوية وفريدة
   */
  ADMIN_PASSWORD: 'Ahmed@123',

  /**
   * المفتاح السري لتشفير License Keys
   * يُستخدم في تشفير وفك تشفير مفاتيح الترخيص
   * 
   * ⚠️ غيّر هذه القيمة إلى نص عشوائي طويل
   * يمكنك استخدام: https://randomkeygen.com/
   */
  SECRET_KEY: 'female-gauge-wisdom',

  /**
   * مفتاح تشفير التخزين
   * يُستخدم لتشفير ملف التراخيص المخزن
   * 
   * ⚠️ غيّر هذه القيمة إلى نص عشوائي طويل
   */
  ENCRYPTION_KEY: 'salonak-encryption-key-2026',

  /**
   * اسم ملف التخزين
   * يحدد اسم الملف الذي يُخزن فيه الترخيص
   */
  STORE_NAME: 'license-config',

  /**
   * معلومات البرنامج
   */
  APP_INFO: {
    name: 'Salonak System',
    version: '1.0.0',
    year: '2026',
    developer: 'Salonak'
  },

  /**
   * رسائل الخطأ المخصصة
   */
  ERROR_MESSAGES: {
    NOT_ACTIVATED: {
      ar: 'البرنامج غير مفعل',
      en: 'Software is not activated'
    },
    HARDWARE_MISMATCH: {
      ar: 'الجهاز غير مصرح به',
      en: 'Unauthorized device'
    },
    INVALID_KEY: {
      ar: 'مفتاح الترخيص غير صحيح',
      en: 'Invalid license key'
    },
    WRONG_DEVICE: {
      ar: 'مفتاح الترخيص غير صالح لهذا الجهاز',
      en: 'License key is not valid for this device'
    }
  },

  /**
   * إعدادات متقدمة
   */
  ADVANCED: {
    /**
     * تفعيل وضع التطوير
     * في وضع التطوير، يتم تخطي فحص الترخيص
     * 
     * ⚠️ تأكد من تعطيل هذا في الإنتاج!
     */
    DEV_MODE_SKIP_LICENSE: false,

    /**
     * عرض معلومات إضافية في الأخطاء
     * مفيد للتطوير والتشخيص
     */
    VERBOSE_ERRORS: true,

    /**
     * السماح بإعادة التفعيل
     * إذا كان true، يمكن تفعيل البرنامج مرة أخرى حتى لو كان مفعلاً
     */
    ALLOW_REACTIVATION: false
  }
};

/**
 * دالة للحصول على التكوين
 * يمكن استخدامها لقراءة التكوين من متغيرات البيئة في المستقبل
 */
export function getLicenseConfig() {
  return LICENSE_CONFIG;
}

/**
 * التحقق من صحة التكوين
 * يتحقق من أن جميع القيم المطلوبة موجودة
 */
export function validateConfig() {
  const warnings = [];

  // التحقق من كلمة مرور المسؤول
  if (LICENSE_CONFIG.ADMIN_PASSWORD === 'Salonak@License') {
    warnings.push('⚠️ تحذير: كلمة مرور المسؤول لا تزال القيمة الافتراضية!');
  }

  // التحقق من المفتاح السري
  if (LICENSE_CONFIG.SECRET_KEY === 'SALONAK_SECRET_2026') {
    warnings.push('⚠️ تحذير: المفتاح السري لا يزال القيمة الافتراضية!');
  }

  // التحقق من مفتاح التشفير
  if (LICENSE_CONFIG.ENCRYPTION_KEY === 'salonak-encryption-key-2026') {
    warnings.push('⚠️ تحذير: مفتاح التشفير لا يزال القيمة الافتراضية!');
  }

  // التحقق من وضع التطوير
  if (LICENSE_CONFIG.ADVANCED.DEV_MODE_SKIP_LICENSE) {
    warnings.push('⚠️ تحذير: وضع التطوير مفعّل - سيتم تخطي فحص الترخيص!');
  }

  return {
    isValid: warnings.length === 0,
    warnings
  };
}

export default LICENSE_CONFIG;
