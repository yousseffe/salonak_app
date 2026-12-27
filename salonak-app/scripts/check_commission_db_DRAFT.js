
import { getDatabase } from '../electron/config/database.js';
import { Employee } from '../electron/models/Employee.js';
import { EmployeeServiceCommission } from '../electron/models/EmployeeServiceCommission.js';
import { Service } from '../electron/models/Service.js';

async function checkCommissionConfig() {
  console.log("=== CHECKING COMMISSION CONFIGURATION ===");
  
  const db = await getDatabase();
  
  // 1. Check Employees
  const employees = await Employee.findAll();
  console.log(`\nFound ${employees.length} employees:`);
  
  for (const emp of employees) {
    console.log(`\n[Employee] ${emp.name} (ID: ${emp.id})`);
    console.log(`   - Salary Type: ${emp.salaryType}`);
    console.log(`   - Default Commission: ${emp.defaultCommissionValue} (${emp.defaultCommissionType})`);
    
    // 2. Check Custom Commissions for this employee
    const commissions = await EmployeeServiceCommission.findAll({
      where: { employeeId: emp.id }
    });
    
    if (commissions.length > 0) {
      console.log(`   - Custom Service Commissions: ${commissions.length} found`);
      commissions.forEach(c => {
         console.log(`     * Service ${c.serviceId}: ${c.commissionValue} (${c.commissionType})`);
      });
    } else {
      console.log(`   - No custom service commissions set.`);
    }
  }
}

// Helper to init DB connection for script
import { app } from 'electron';
import path from 'path';

// Mock electron app for path resolution if not in electron
if (!app) {
    // This part is tricky in pure node script if models depend on 'electron' module
    // But since we are running via 'run_command' which uses node, we might face issues if models import 'electron'
    // The previously shown files import 'app' from 'electron'.
    // We can't easily run this script if it imports electron.
}

// ACTUALLY: The user's project is an Electron app. Running this script with 'node' might fail due to 'import { app } from "electron"'.
// I will inspect the files again. 'config/database.js' imports 'app' from 'electron'.
// So I cannot run this script directly with 'node'.
