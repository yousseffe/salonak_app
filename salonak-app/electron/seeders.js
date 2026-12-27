import { User } from './models/User.js';
import { Account } from './models/Account.js';
import { AccountTransaction } from './models/AccountTransaction.js';
import { defaultAdmin, defaultAccounts } from './seed-data.js';
import bcrypt from 'bcryptjs';

// Import attendance module models so they get synced with database
import { Attendance } from './models/Attendance.js';
import { AttendanceRule } from './models/AttendanceRule.js';
import { MonthlyGraceBalance } from './models/MonthlyGraceBalance.js';
import { Deduction } from './models/Deduction.js';
import { Incentive } from './models/Incentive.js';
import { EmployeeAcknowledgment } from './models/EmployeeAcknowledgment.js';
import { AttendanceAuditLog } from './models/AttendanceAuditLog.js';
import { EmployeeHoliday } from './models/EmployeeHoliday.js';

// Import commission system models
import { EmployeeServiceCommission } from './models/EmployeeServiceCommission.js';
import { EmployeeProductCommission } from './models/EmployeeProductCommission.js';
import { CommissionLog } from './models/CommissionLog.js';

// Force tables to be registered by referencing them
const ATTENDANCE_MODELS = [Attendance, AttendanceRule, MonthlyGraceBalance, Deduction, Incentive, EmployeeAcknowledgment, AttendanceAuditLog, EmployeeHoliday];
const COMMISSION_MODELS = [EmployeeServiceCommission, EmployeeProductCommission, CommissionLog];
const ACCOUNTING_MODELS = [AccountTransaction];

/**
 * Seed default admin user
 */
export async function seedDefaultAdmin() {
  try {
    const existingAdmin = await User.findOne({ where: { email: defaultAdmin.email } });
    
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(defaultAdmin.password, 10);
      
      await User.create({
        email: defaultAdmin.email,
        password: hashedPassword,
        name: defaultAdmin.name,
        role: defaultAdmin.role,
      });
      
      console.log('✅ Default admin user created');
      console.log(`   Email: ${defaultAdmin.email}`);
      console.log(`   Password: ${defaultAdmin.password}`);
    }
  } catch (error) {
    console.error('❌ Failed to seed default admin:', error);
  }
}

/**
 * Seed default payment accounts
 */
export async function seedDefaultAccounts() {
  try {
    const existingAccounts = await Account.count();
    
    if (existingAccounts === 0) {
      for (const accountData of defaultAccounts) {
        await Account.create(accountData);
      }
      
      console.log(`✅ Created ${defaultAccounts.length} default payment accounts`);
      defaultAccounts.forEach(acc => {
        console.log(`   - ${acc.name} (${acc.type})`);
      });
    }
  } catch (error) {
    console.error('❌ Failed to seed default accounts:', error);
  }
}

/**
 * Seed default employees if none exist
 */
export async function seedEmployees() {
  try {
    const { Employee } = await import('./models/Employee.js');
    const count = await Employee.count();
    
    if (count === 0) {
      console.log('🌱 Seeding default employees...');
      const employees = [
        { name: 'مينا عادل', position: 'حلاق', phone: '01234567891', baseSalary: 6000, fixedSalary: 5000, commissionRate: 10, shiftStart: '10:00', shiftEnd: '22:00', isActive: true },
        { name: 'جورج سمير', position: 'مساعد', phone: '01234567892', baseSalary: 4500, fixedSalary: 4000, commissionRate: 5, shiftStart: '11:00', shiftEnd: '23:00', isActive: true },
        { name: 'مارك هاني', position: 'كاشير', phone: '01234567893', baseSalary: 5000, fixedSalary: 5000, commissionRate: 2, shiftStart: '09:00', shiftEnd: '21:00', isActive: true },
      ];
      
      for (const emp of employees) {
        await Employee.create(emp);
      }
      console.log(`✅ Created ${employees.length} employees`);
    }
  } catch (error) {
    console.error('❌ Failed to seed employees:', error);
  }
}

/**
 * Seed mock attendance data for the current month
 */
export async function seedAttendanceData() {
  try {
    const { Attendance } = await import('./models/Attendance.js');
    const { Employee } = await import('./models/Employee.js');
    const { Deduction } = await import('./models/Deduction.js');
    
    const count = await Attendance.count();
    if (count > 0) return; // Skip if data exists

    console.log('🌱 Seeding mock attendance data...');
    const employees = await Employee.findAll();
    if (employees.length === 0) return;

    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    for (let day = 1; day <= Math.min(daysInMonth, today.getDate()); day++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dateObj = new Date(dateStr);
      
      // Skip Fridays (example off day)
      // if (dateObj.getDay() === 5) continue;

      for (const emp of employees) {
        // Random check-in time around shift start
        const isLate = Math.random() > 0.8;
        const hour = parseInt(emp.shiftStart.split(':')[0]);
        const checkInHour = isLate ? hour + Math.floor(Math.random() * 2) : hour;
        const checkInMin = isLate ? Math.floor(Math.random() * 59) : Math.floor(Math.random() * 15);
        
        const checkInTime = new Date(dateObj);
        checkInTime.setHours(checkInHour, checkInMin, 0);

        const checkOutTime = new Date(dateObj);
        checkOutTime.setHours(parseInt(emp.shiftEnd.split(':')[0]), 0, 0);

        const lateMinutes = isLate ? (checkInHour - hour) * 60 + checkInMin : 0;
        
        const isPeakDay = [4, 5].includes(dateObj.getDay()); // Thu, Fri peak

        const attendance = await Attendance.create({
          employeeId: emp.id,
          date: dateStr,
          checkInTime: checkInTime,
          checkOutTime: checkOutTime,
          status: isLate ? 'late' : 'present',
          lateMinutes: lateMinutes,
          isPeakDay: isPeakDay,
          overtimeMinutes: isPeakDay ? 60 : 0, // 1 hour overtime on peak days
        });

        // Add deduction if very late
        if (lateMinutes > 30) {
          await Deduction.create({
            employeeId: emp.id,
            attendanceId: attendance.id,
            date: dateStr,
            amount: 50,
            reason: 'تأخير تجاوز 30 دقيقة',
            type: 'late',
            lateMinutes: lateMinutes,
            isAutoCalculated: true
          });
        }
      }
    }
    console.log('✅ Mock attendance data seeded');

  } catch (error) {
    console.error('❌ Failed to seed attendance data:', error);
  }
}

/**
 * Seed attendance rules
 */
export async function seedAttendanceRules() {
  try {
    const attendanceRuleService = (await import('./services/attendanceRuleService.js')).default;
    await attendanceRuleService.seedDefaults();
  } catch (error) {
    console.error('❌ Failed to seed attendance rules:', error);
  }
}

/**
 * Run all seeders
 */
export async function runSeeders() {
  console.log('\n🌱 Running database seeders...');
  await seedDefaultAdmin();
  await seedDefaultAccounts();
  await seedAttendanceRules();
  // await seedEmployees();
  // await seedAttendanceData();
  console.log('🌱 Seeding complete\n');
}
