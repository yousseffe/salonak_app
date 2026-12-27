import { setupAuthHandlers } from './handlers/auth.js';
import { setupCustomerHandlers } from './handlers/customers.js';
import { setupInvoiceHandlers } from './handlers/invoices.js';
import { setupProductHandlers } from './handlers/products.js';
import { setupExpenseHandlers } from './handlers/expenses.js';
import { setupDashboardHandlers } from './handlers/dashboard.js';
import { setupServicesHandlers } from './handlers/services.js';
import { setupCategoryHandlers } from './handlers/categories.js';
import { setupAccountHandlers } from './handlers/accounts.js';
import { setupSettingsHandlers } from './handlers/settings.js';
import { setupBackupHandlers } from './handlers/backup.js';
import { setupEmployeeHandlers } from './handlers/employees.js';

// Attendance Module Handlers
import { registerAttendanceIpc } from './attendanceIpc.js';
import { registerAttendanceRuleIpc } from './attendanceRuleIpc.js';
import { registerDeductionIpc } from './deductionIpc.js';
import { registerIncentiveIpc } from './incentiveIpc.js';
import { registerAttendanceReportIpc } from './attendanceReportIpc.js';
import { registerAcknowledgmentIpc } from './acknowledgmentIpc.js';
import { registerEmployeeHolidayIpc } from './employeeHolidayIpc.js';

// Commission System Handlers
import { setupCommissionIpc } from './commissionIpc.js';
import { setupSalaryReportIpc } from './salaryReportIpc.js';
import { setupBonusIpc } from './bonusIpc.js';
import { registerSalaryAdjustmentHandlers } from './salaryAdjustmentIpc.js';
import { registerAuditLogIpc } from './auditLogIpc.js';
import { registerFingerprintIpc } from './fingerprintIpc.js';

/**
 * Initialize all IPC handlers
 * Call this once in electron/main.js during app initialization
 */
export function setupIPCBridge() {
  console.log('🔌 Setting up IPC Bridge...');

  setupAuthHandlers();
  setupCustomerHandlers();
  setupInvoiceHandlers();
  setupProductHandlers();
  setupExpenseHandlers();
  setupDashboardHandlers();
  setupServicesHandlers();
  setupCategoryHandlers();
  setupAccountHandlers();
  setupSettingsHandlers();
  setupBackupHandlers();
  setupEmployeeHandlers();

  // Attendance Module
  registerAttendanceIpc();
  registerAttendanceRuleIpc();
  registerDeductionIpc();
  registerIncentiveIpc();
  registerAttendanceReportIpc();
  registerAcknowledgmentIpc();
  registerEmployeeHolidayIpc();
  registerFingerprintIpc();

  // Commission System
  setupCommissionIpc();
  setupSalaryReportIpc();

  // Bonus System
  setupBonusIpc();
  
  // Salary Adjustments
  registerSalaryAdjustmentHandlers();
  registerAuditLogIpc();

  console.log('✅ IPC Bridge initialized successfully');
}
