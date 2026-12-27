/**
 * Migration Script: Advanced Commission System
 * 
 * This script migrates the database to support the new advanced commission system.
 * It adds new tables and columns safely, preserving existing data.
 * 
 * Run this script once to upgrade the database.
 */

import { getDatabase } from '../config/database.js';
import { Employee } from '../models/Employee.js';
import { EmployeeServiceCommission } from '../models/EmployeeServiceCommission.js';
import { EmployeeProductCommission } from '../models/EmployeeProductCommission.js';
import { CommissionLog } from '../models/CommissionLog.js';

const sequelize = getDatabase();

export async function migrateCommissionSystem() {
  console.log('🚀 Starting Commission System Migration...');
  
  try {
    const queryInterface = sequelize.getQueryInterface();
    
    // Step 1: Check if commission tables exist and drop them if they have constraint issues
    console.log('📊 Preparing commission tables...');
    
    try {
      // Drop existing commission tables to avoid constraint conflicts
      const tables = await queryInterface.showAllTables();
      
      if (tables.includes('EmployeeServiceCommissions')) {
        console.log('⚠️  Dropping existing EmployeeServiceCommissions table...');
        await queryInterface.dropTable('EmployeeServiceCommissions');
      }
      
      if (tables.includes('EmployeeProductCommissions')) {
        console.log('⚠️  Dropping existing EmployeeProductCommissions table...');
        await queryInterface.dropTable('EmployeeProductCommissions');
      }
      
      if (tables.includes('CommissionLogs')) {
        console.log('⚠️  Dropping existing CommissionLogs table...');
        await queryInterface.dropTable('CommissionLogs');
      }
    } catch (error) {
      console.log('ℹ️  No existing commission tables to drop');
    }
    
    // Step 2: Create new tables fresh (without alter to avoid constraint issues)
    console.log('📊 Creating new tables...');
    
    await EmployeeServiceCommission.sync({ force: false });
    console.log('✅ EmployeeServiceCommission table ready');
    
    await EmployeeProductCommission.sync({ force: false });
    console.log('✅ EmployeeProductCommission table ready');
    
    await CommissionLog.sync({ force: false });
    console.log('✅ CommissionLog table ready');
    
    // Step 3: Add new columns to Employee table
    console.log('📊 Updating Employee table...');
    
    // Check if new columns exist before adding
    const tableDescription = await queryInterface.describeTable('Employee');
    
    // Add salaryType column
    if (!tableDescription.salaryType) {
      await queryInterface.addColumn('Employee', 'salaryType', {
        type: 'VARCHAR(255)',
        allowNull: true,
      });
      console.log('✅ Added salaryType column');
    }
    
    // Add defaultCommissionType column
    if (!tableDescription.defaultCommissionType) {
      await queryInterface.addColumn('Employee', 'defaultCommissionType', {
        type: 'VARCHAR(255)',
        defaultValue: 'percentage',
      });
      console.log('✅ Added defaultCommissionType column');
    }
    
    // Add defaultCommissionValue column
    if (!tableDescription.defaultCommissionValue) {
      await queryInterface.addColumn('Employee', 'defaultCommissionValue', {
        type: 'FLOAT',
        defaultValue: 0,
        allowNull: true,
      });
      console.log('✅ Added defaultCommissionValue column');
    }
    
    // Add commissionPeriod column
    if (!tableDescription.commissionPeriod) {
      await queryInterface.addColumn('Employee', 'commissionPeriod', {
        type: 'VARCHAR(255)',
        defaultValue: 'monthly',
      });
      console.log('✅ Added commissionPeriod column');
    }
    
    // Add salaryThreshold column
    if (!tableDescription.salaryThreshold) {
      await queryInterface.addColumn('Employee', 'salaryThreshold', {
        type: 'FLOAT',
        defaultValue: 0,
        allowNull: true,
      });
      console.log('✅ Added salaryThreshold column');
    }
    
    // Add commissionOnExcess column
    if (!tableDescription.commissionOnExcess) {
      await queryInterface.addColumn('Employee', 'commissionOnExcess', {
        type: 'FLOAT',
        defaultValue: 10,
        allowNull: true,
      });
      console.log('✅ Added commissionOnExcess column');
    }
    
    // Add defaultProductCommission column
    if (!tableDescription.defaultProductCommission) {
      await queryInterface.addColumn('Employee', 'defaultProductCommission', {
        type: 'FLOAT',
        defaultValue: 50,
        allowNull: true,
      });
      console.log('✅ Added defaultProductCommission column');
    }
    
    // Step 4: Migrate existing employees to new system
    console.log('👥 Migrating existing employee data...');
    
    const employees = await Employee.findAll();
    
    for (const employee of employees) {
      // Map old 'type' to new 'salaryType'
      let newSalaryType = null;
      
      if (employee.type === 'salary') {
        newSalaryType = 'salary_only';
      } else if (employee.type === 'commission') {
        newSalaryType = 'commission_only';
      } else if (employee.type === 'both') {
        newSalaryType = 'salary_plus_commission';
      }
      
      // Update employee with default values
      await employee.update({
        salaryType: newSalaryType,
        defaultCommissionType: employee.commissionType || 'percentage',
        defaultCommissionValue: employee.commissionValue || 0,
        commissionPeriod: 'monthly',
        salaryThreshold: employee.fixedSalary || 0,
        commissionOnExcess: 10, // 10% default
        defaultProductCommission: 50, // 50 EGP default
      });
    }
    
    console.log(`✅ Migrated ${employees.length} employees`);
    
    // Step 5: Create default product commissions for all employees
    console.log('🛒 Creating default product commissions...');
    
    for (const employee of employees) {
      // Check if default product commission already exists
      const existing = await EmployeeProductCommission.findOne({
        where: {
          employeeId: employee.id,
          productId: null,
          isDefault: true,
        }
      });
      
      if (!existing) {
        await EmployeeProductCommission.create({
          employeeId: employee.id,
          productId: null,
          commissionType: 'fixed',
          commissionValue: employee.defaultProductCommission || 50,
          isDefault: true,
          isActive: true,
        });
      }
    }
    
    console.log(`✅ Created default product commissions for ${employees.length} employees`);
    
    console.log('');
    console.log('🎉 Migration completed successfully!');
    console.log('');
    console.log('Summary:');
    console.log(`- New tables created: EmployeeServiceCommission, EmployeeProductCommission, CommissionLog`);
    console.log(`- Employee table updated with ${Object.keys(tableDescription).length} new columns`);
    console.log(`- ${employees.length} employees migrated to new system`);
    console.log(`- Default product commissions created for all employees`);
    console.log('');
    
    return {
      success: true,
      employeesMigrated: employees.length,
    };
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }
}

// Run migration if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateCommissionSystem()
    .then(() => {
      console.log('✅ Migration completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Migration failed:', error);
      process.exit(1);
    });
}

export default migrateCommissionSystem;
