/**
 * Auto-Migration System
 * 
 * This module automatically runs database migrations on app startup
 * to ensure backward compatibility with older database versions.
 * 
 * It safely adds missing columns and tables without losing any data.
 */

import { getDatabase } from '../config/database.js';
import { migrateCommissionSystem } from './migrate-commission-system.js';
import { migrateAccountTransactions } from './migrate-account-transactions.js';
import { migrateFingerprintSystem } from './migrate-fingerprint-system.js';

/**
 * Check if a column exists in a table
 */
async function columnExists(tableName, columnName) {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const tableDescription = await queryInterface.describeTable(tableName);
    return !!tableDescription[columnName];
  } catch (error) {
    console.error(`Error checking column ${columnName} in ${tableName}:`, error);
    return false;
  }
}

/**
 * Check if a table exists
 */
async function tableExists(tableName) {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const tables = await queryInterface.showAllTables();
    return tables.includes(tableName);
  } catch (error) {
    console.error(`Error checking table ${tableName}:`, error);
    return false;
  }
}

/**
 * Check if commission system migration is needed
 */
async function needsCommissionMigration() {
  try {
    // Check if the new commission columns exist in Employee table
    const hasDefaultCommissionType = await columnExists('Employee', 'defaultCommissionType');
    const hasDefaultCommissionValue = await columnExists('Employee', 'defaultCommissionValue');
    const hasSalaryType = await columnExists('Employee', 'salaryType');
    
    // Check if new tables exist
    const hasServiceCommissionTable = await tableExists('EmployeeServiceCommission');
    const hasProductCommissionTable = await tableExists('EmployeeProductCommission');
    
    // If any of these are missing, we need to migrate
    return !(hasDefaultCommissionType && hasDefaultCommissionValue && hasSalaryType && 
             hasServiceCommissionTable && hasProductCommissionTable);
  } catch (error) {
    console.error('Error checking migration status:', error);
    return false;
  }
}

/**
 * Check if attendance system tables need to be created
 */
async function needsAttendanceTables() {
  try {
    const hasAttendanceRule = await tableExists('AttendanceRule');
    const hasAttendanceAuditLog = await tableExists('AttendanceAuditLog');
    
    return !(hasAttendanceRule && hasAttendanceAuditLog);
  } catch (error) {
    console.error('Error checking attendance tables:', error);
    return false;
  }
}

/**
 * Create attendance tables if they don't exist
 */
async function createAttendanceTables() {
  try {
    console.log('📊 Creating attendance system tables...');
    
    const { AttendanceRule } = await import('../models/AttendanceRule.js');
    const { AttendanceAuditLog } = await import('../models/AttendanceAuditLog.js');
    
    await AttendanceRule.sync({ alter: true });
    console.log('✅ AttendanceRule table ready');
    
    await AttendanceAuditLog.sync({ alter: true });
    console.log('✅ AttendanceAuditLog table ready');
    
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to create attendance tables:', error);
    throw error;
  }
}

/**
 * Check if employee shift columns need to be added
 */
async function needsShiftMigration() {
  try {
    const hasShiftStart = await columnExists('Employee', 'shiftStart');
    const hasShiftEnd = await columnExists('Employee', 'shiftEnd');
    
    return !(hasShiftStart && hasShiftEnd);
  } catch (error) {
    console.error('Error checking shift columns:', error);
    return false;
  }
}

/**
 * Migrate employee shift columns
 */
async function migrateShiftColumns() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasShiftStart = await columnExists('Employee', 'shiftStart');
    if (!hasShiftStart) {
      await queryInterface.addColumn('Employee', 'shiftStart', {
        type: 'TIME',
        defaultValue: '11:00:00',
        allowNull: true
      });
      console.log('✅ Added shiftStart column');
    }
    
    const hasShiftEnd = await columnExists('Employee', 'shiftEnd');
    if (!hasShiftEnd) {
      await queryInterface.addColumn('Employee', 'shiftEnd', {
        type: 'TIME',
        defaultValue: '21:00:00',
        allowNull: true
      });
      console.log('✅ Added shiftEnd column');
    }
    
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to add shift columns:', error);
    throw error;
  }
}

/**
 * Check if ServiceExecution table needs to be created
 */
async function needsServiceExecutionTable() {
  try {
    return !(await tableExists('ServiceExecution'));
  } catch (error) {
    console.error('Error checking ServiceExecution table:', error);
    return false;
  }
}

/**
 * Create ServiceExecution table if it doesn't exist
 */
async function createServiceExecutionTable() {
  try {
    console.log('📊 Creating ServiceExecution table...');
    
    const { ServiceExecution } = await import('../models/ServiceExecution.js');
    
    await ServiceExecution.sync({ alter: true });
    console.log('✅ ServiceExecution table ready');
    
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to create ServiceExecution table:', error);
    throw error;
  }
}


/**
 * Check if Category icon column needs to be added
 */
async function needsCategoryIconMigration() {
  try {
    return !(await columnExists('Category', 'icon'));
  } catch (error) {
    console.error('Error checking Category icon column:', error);
    return false;
  }
}

/**
 * Migrate Category icon column
 */
async function migrateCategoryIcon() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasIcon = await columnExists('Category', 'icon');
    if (!hasIcon) {
      await queryInterface.addColumn('Category', 'icon', {
        type: 'STRING',
        defaultValue: 'Scissors',
        allowNull: true
      });
      console.log('✅ Added icon column to Category');
    }
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to add icon column to Category:', error);
    throw error;
  }
}

/**
 * Check if Invoice isDraft column needs to be added
 */
async function needsInvoiceDraftMigration() {
  try {
    return !(await columnExists('Invoice', 'isDraft'));
  } catch (error) {
    console.error('Error checking Invoice isDraft column:', error);
    return false;
  }
}

/**
 * Migrate Invoice isDraft column
 */
async function migrateInvoiceDraft() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasDraft = await columnExists('Invoice', 'isDraft');
    if (!hasDraft) {
      await queryInterface.addColumn('Invoice', 'isDraft', {
        type: 'BOOLEAN',
        defaultValue: false,
        allowNull: true
      });
      console.log('✅ Added isDraft column to Invoice');
    }
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to add isDraft column to Invoice:', error);
    throw error;
  }
}

/**
 * Check if Category description column needs to be added
 */
async function needsCategoryDescriptionMigration() {
  try {
    return !(await columnExists('Category', 'description'));
  } catch (error) {
    console.error('Error checking Category description column:', error);
    return false;
  }
}

/**
 * Migrate Category description column
 */
async function migrateCategoryDescription() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasDesc = await columnExists('Category', 'description');
    if (!hasDesc) {
      await queryInterface.addColumn('Category', 'description', {
        type: 'STRING',
        allowNull: true
      });
      console.log('✅ Added description column to Category');
    }
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to add description column to Category:', error);
    throw error;
  }
}

/**
 * Check if Employee salaryPeriod column needs to be added
 * (New Salary System - supports daily/weekly/monthly periods)
 */
async function needsSalaryPeriodMigration() {
  try {
    return !(await columnExists('Employee', 'salaryPeriod'));
  } catch (error) {
    console.error('Error checking Employee salaryPeriod column:', error);
    return false;
  }
}

/**
 * Migrate Employee salaryPeriod column
 * 
 * فترات القبض:
 * - daily: يومي
 * - weekly: أسبوعي
 * - monthly: شهري
 */
async function migrateSalaryPeriod() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasSalaryPeriod = await columnExists('Employee', 'salaryPeriod');
    if (!hasSalaryPeriod) {
      await queryInterface.addColumn('Employee', 'salaryPeriod', {
        type: 'VARCHAR(255)',
        defaultValue: 'monthly',
        allowNull: true
      });
      console.log('✅ Added salaryPeriod column to Employee');
      
      // Migrate existing commissionPeriod values to salaryPeriod
      await sequelize.query(`
        UPDATE Employee 
        SET salaryPeriod = COALESCE(commissionPeriod, 'monthly')
        WHERE salaryPeriod IS NULL OR salaryPeriod = ''
      `);
      console.log('✅ Migrated commissionPeriod values to salaryPeriod');
    }
    return { success: true };
  } catch (error) {
  }
}

/**
 * Check if earlyDepartureMinutes column needs to be added to Attendance
 */
async function needsAttendanceEarlyDepartureMigration() {
  try {
    return !(await columnExists('Attendance', 'earlyDepartureMinutes'));
  } catch (error) {
    console.error('Error checking Attendance earlyDepartureMinutes column:', error);
    return false;
  }
}

/**
 * Migrate Attendance earlyDepartureMinutes column
 */
async function migrateAttendanceEarlyDeparture() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasCol = await columnExists('Attendance', 'earlyDepartureMinutes');
    if (!hasCol) {
      await queryInterface.addColumn('Attendance', 'earlyDepartureMinutes', {
        type: 'INTEGER',
        defaultValue: 0,
        allowNull: false
      });
      console.log('✅ Added earlyDepartureMinutes column to Attendance');
    }
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to add earlyDepartureMinutes column to Attendance:', error);
    throw error;
  }
}


/**
 * Check if employee deduction value columns need to be added
 */
async function needsEmployeeDeductionValuesMigration() {
  try {
    const hasFullDay = await columnExists('Employee', 'deductionFullDayValue');
    const hasHalfDay = await columnExists('Employee', 'deductionHalfDayValue');
    
    return !(hasFullDay && hasHalfDay);
  } catch (error) {
    console.error('Error checking Employee deduction value columns:', error);
    return false;
  }
}

/**
 * Migrate Employee deduction value columns
 */
async function migrateEmployeeDeductionValues() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasFullDay = await columnExists('Employee', 'deductionFullDayValue');
    if (!hasFullDay) {
      await queryInterface.addColumn('Employee', 'deductionFullDayValue', {
        type: 'FLOAT',
        defaultValue: 0,
        allowNull: true
      });
      console.log('✅ Added deductionFullDayValue column to Employee');
    }

    const hasHalfDay = await columnExists('Employee', 'deductionHalfDayValue');
    if (!hasHalfDay) {
      await queryInterface.addColumn('Employee', 'deductionHalfDayValue', {
        type: 'FLOAT',
        defaultValue: 0,
        allowNull: true
      });
      console.log('✅ Added deductionHalfDayValue column to Employee');
    }
    
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to add deduction value columns to Employee:', error);
    throw error;
  }
}

/**
 * Check if EmployeeHoliday table needs to be created
 */
async function needsEmployeeHolidayTable() {
  try {
    return !(await tableExists('EmployeeHoliday'));
  } catch (error) {
    console.error('Error checking EmployeeHoliday table:', error);
    return false;
  }
}

/**
 * Create EmployeeHoliday table if it doesn't exist
 */
async function createEmployeeHolidayTable() {
  try {
    console.log('📊 Creating EmployeeHoliday table...');
    
    const { EmployeeHoliday } = await import('../models/EmployeeHoliday.js');
    
    await EmployeeHoliday.sync({ force: false, alter: false });
    console.log('✅ EmployeeHoliday table ready');
    
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to create EmployeeHoliday table:', error);
    throw error;
  }
}

/**
 * Check if Product costPrice column needs to be added
 */
async function needsProductCostPriceMigration() {
  try {
    return !(await columnExists('Product', 'costPrice'));
  } catch (error) {
    console.error('Error checking Product costPrice column:', error);
    return false;
  }
}

/**
 * Migrate Product costPrice column
 */
async function migrateProductCostPrice() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  
  try {
    const hasCostPrice = await columnExists('Product', 'costPrice');
    if (!hasCostPrice) {
      await queryInterface.addColumn('Product', 'costPrice', {
        type: 'FLOAT',
        defaultValue: 0,
        allowNull: false
      });
      console.log('✅ Added costPrice column to Product');
    }
    return { success: true };
  } catch (error) {
    console.error('❌ Failed to add costPrice column to Product:', error);
    throw error;
  }
}

export async function runAutoMigrations() {
  console.log('');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║   Auto-Migration System                                ║');
  console.log('║   Checking for database updates...                     ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log('');
  
  try {
    // ------------------------------------------------------------------------
    // 1. Commission System Migration
    // ------------------------------------------------------------------------
    try {
      const needsCommission = await needsCommissionMigration();
      
      if (needsCommission) {
        console.log('📊 Detected old database schema');
        console.log('🔄 Running commission system migration...');
        
        await migrateCommissionSystem();
        console.log('✅ Commission system updated successfully!');
      } else {
        console.log('✅ Commission system is up to date');
      }
    } catch (err) {
      console.error('❌ Commission migration failed:', err.message);
      // Continue to next migration
    }
    
    // ------------------------------------------------------------------------
    // 2. Attendance System Migration
    // ------------------------------------------------------------------------
    try {
      const needsAttendance = await needsAttendanceTables();
      
      if (needsAttendance) {
        console.log('📊 Creating attendance system tables...');
        
        await createAttendanceTables();
        console.log('✅ Attendance system tables created!');
      } else {
        console.log('✅ Attendance system is up to date');
      }
    } catch (err) {
      console.error('❌ Attendance migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 3. Employee Shifts Migration
    // ------------------------------------------------------------------------
    try {
      const needsShift = await needsShiftMigration();
      
      if (needsShift) {
        console.log('📊 Updating employee shift columns...');
        
        await migrateShiftColumns();
        console.log('✅ Employee shift columns added!');
      } else {
        console.log('✅ Employee shift columns are up to date');
      }
    } catch (err) {
      console.error('❌ Shift migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 4. Service Execution Migration
    // ------------------------------------------------------------------------
    try {
      const needsServiceExecution = await needsServiceExecutionTable();
      
      if (needsServiceExecution) {
        console.log('📊 Creating ServiceExecution table...');
        
        await createServiceExecutionTable();
        console.log('✅ ServiceExecution table created!');
      } else {
        console.log('✅ ServiceExecution table is up to date');
      }
    } catch (err) {
      console.error('❌ ServiceExecution migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 5. Category Icon Migration
    // ------------------------------------------------------------------------
    try {
      const needsCategoryIcon = await needsCategoryIconMigration();
      
      if (needsCategoryIcon) {
        console.log('📊 Updating category icon column...');
        
        await migrateCategoryIcon();
        console.log('✅ Category icon column added!');
      } else {
        console.log('✅ Category icon column is up to date');
      }
    } catch (err) {
      console.error('❌ Category icon migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 6. Invoice isDraft Migration
    // ------------------------------------------------------------------------
    try {
      const needsInvoiceDraft = await needsInvoiceDraftMigration();
      
      if (needsInvoiceDraft) {
        console.log('📊 Updating invoice draft column...');
        
        await migrateInvoiceDraft();
        console.log('✅ Invoice draft column added!');
      } else {
        console.log('✅ Invoice draft column is up to date');
      }
    } catch (err) {
      console.error('❌ Invoice draft migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 7. Category Description Migration
    // ------------------------------------------------------------------------
    try {
      const needsCategoryDesc = await needsCategoryDescriptionMigration();
      
      if (needsCategoryDesc) {
        console.log('📊 Updating category description column...');
        
        await migrateCategoryDescription();
        console.log('✅ Category description column added!');
      } else {
        console.log('✅ Category description column is up to date');
      }
    } catch (err) {
      console.error('❌ Category description migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 8. Employee Salary Period Migration (New Salary System)
    // ------------------------------------------------------------------------
    try {
      const needsSalaryPeriod = await needsSalaryPeriodMigration();
      
      if (needsSalaryPeriod) {
        console.log('📊 Updating employee salary period column...');
        
        await migrateSalaryPeriod();
        console.log('✅ Employee salary period column added!');
      } else {
        console.log('✅ Employee salary period column is up to date');
      }
    } catch (err) {
      console.error('❌ Employee salary period migration failed:', err.message);
    }
    
    // ------------------------------------------------------------------------
    // 9. Attendance Early Departure Migration
    // ------------------------------------------------------------------------
    try {
      const needsEarlyDeparture = await needsAttendanceEarlyDepartureMigration();
      
      if (needsEarlyDeparture) {
        console.log('📊 Updating attendance early departure column...');
        
        await migrateAttendanceEarlyDeparture();
        console.log('✅ Attendance early departure column added!');
      } else {
        console.log('✅ Attendance early departure column is up to date');
      }
    } catch (err) {
      console.error('❌ Attendance early departure migration failed:', err.message);
    }
    

    
    // ------------------------------------------------------------------------
    // 10. Employee Deduction Values Migration
    // ------------------------------------------------------------------------
    try {
      const needsDeductionValues = await needsEmployeeDeductionValuesMigration();
      
      if (needsDeductionValues) {
        console.log('📊 Updating employee deduction values columns...');
        
        await migrateEmployeeDeductionValues();
        console.log('✅ Employee deduction values columns added!');
      } else {
        console.log('✅ Employee deduction values columns are up to date');
      }
    } catch (err) {
      console.error('❌ Employee deduction values migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 11. Product Cost Price Migration
    // ------------------------------------------------------------------------
    try {
      const needsCostPrice = await needsProductCostPriceMigration();
      
      if (needsCostPrice) {
        console.log('📊 Updating product cost price column...');
        
        await migrateProductCostPrice();
        console.log('✅ Product cost price column added!');
      } else {
        console.log('✅ Product cost price column is up to date');
      }
    } catch (err) {
      console.error('❌ Product cost price migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 12. EmployeeHoliday Table Migration
    // ------------------------------------------------------------------------
    try {
      const needsHolidayTable = await needsEmployeeHolidayTable();
      
      if (needsHolidayTable) {
        console.log('📊 Creating EmployeeHoliday table...');
        
        await createEmployeeHolidayTable();
        console.log('✅ EmployeeHoliday table created!');
      } else {
        console.log('✅ EmployeeHoliday table is up to date');
      }
    } catch (err) {
      console.error('❌ EmployeeHoliday migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 13. Expense accountId Column Migration (Withdrawal / سحوبات)
    // ------------------------------------------------------------------------
    try {
      const hasExpenseAccountId = await columnExists('Expense', 'accountId');
      if (!hasExpenseAccountId) {
        console.log('📊 Adding accountId column to Expense...');
        const sequelize = getDatabase();
        const queryInterface = sequelize.getQueryInterface();
        await queryInterface.addColumn('Expense', 'accountId', {
          type: 'UUID',
          allowNull: true,
        });
        console.log('✅ accountId column added to Expense');
      } else {
        console.log('✅ Expense accountId column is up to date');
      }
    } catch (err) {
      console.error('❌ Expense accountId migration failed:', err.message);
    }
    
    // ------------------------------------------------------------------------
    // 14. Customer dateOfBirth Column Migration 
    // ------------------------------------------------------------------------
    try {
      const hasDOB = await columnExists('Customer', 'dateOfBirth');
      if (!hasDOB) {
        console.log('📊 Adding dateOfBirth column to Customer...');
        const sequelize = getDatabase();
        const queryInterface = sequelize.getQueryInterface();
        await queryInterface.addColumn('Customer', 'dateOfBirth', {
          type: 'DATEONLY',
          allowNull: true,
        });
        console.log('✅ dateOfBirth column added to Customer');
      } else {
        console.log('✅ Customer dateOfBirth column is up to date');
      }
    } catch (err) {
      console.error('❌ Customer dateOfBirth migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 15. Persistent Account Transaction Ledger
    // ------------------------------------------------------------------------
    try {
      const backfilledCount = await migrateAccountTransactions();
      console.log(`✅ Account transaction ledger is up to date (${backfilledCount} entries backfilled)`);
    } catch (err) {
      console.error('❌ Account transaction ledger migration failed:', err.message);
    }

    // ------------------------------------------------------------------------
    // 16. Fingerprint Integration Tables
    // ------------------------------------------------------------------------
    try {
      const result = await migrateFingerprintSystem();
      console.log(result.created
        ? '✅ Fingerprint integration tables created'
        : '✅ Fingerprint integration tables are up to date');
    } catch (err) {
      console.error('❌ Fingerprint integration migration failed:', err.message);
    }
    
    console.log('');
    console.log('✅ All migrations checks completed!');
    console.log('');
    
  } catch (error) {
    console.error('');
    console.error('╔════════════════════════════════════════════════════════╗');
    console.error('║   Auto-Migration Failed!                              ║');
    console.error('╚════════════════════════════════════════════════════════╝');
    console.error('');
    console.error('Error:', error.message);
    console.error('');
    
    // Don't throw - let the app continue with existing schema
    // This prevents the app from crashing on migration errors
    return { success: false, error: error.message };
  }
}
export default runAutoMigrations;
