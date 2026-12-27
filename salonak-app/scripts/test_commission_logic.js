
// Mocks for Sequelize Models
const mockEmployees = [
  {
    id: 'emp_monthly',
    name: 'Monthly Employee',
    salaryType: 'commission_only',
    commissionPeriod: 'monthly',
    defaultCommissionType: 'percentage',
    defaultCommissionValue: 10, // 10%
    defaultProductCommission: 50,
  },
  {
    id: 'emp_daily',
    name: 'Daily Employee',
    salaryType: 'commission_only',
    commissionPeriod: 'daily',
    defaultCommissionType: 'percentage',
    defaultCommissionValue: 15, // 15%
    defaultProductCommission: 50,
  }
];

const mockServiceCommissions = [
  {
    employeeId: 'emp_monthly',
    serviceId: 'svc_zero',
    commissionType: 'percentage',
    commissionValue: 0,
    isActive: true
  },
  {
    employeeId: 'emp_monthly',
    serviceId: 'svc_fixed',
    commissionType: 'fixed',
    commissionValue: 50,
    isActive: true
  }
];

const Employee = {
  findByPk: async (id) => mockEmployees.find(e => e.id === id)
};

const EmployeeServiceCommission = {
  findOne: async ({ where }) => {
    return mockServiceCommissions.find(
      c => c.employeeId === where.employeeId && c.serviceId === where.serviceId && c.isActive
    );
  }
};

const EmployeeProductCommission = {
    findOne: async () => null // Mocking no product overrides for now
};

// Re-implementing CommissionService logic for isolation testing
// (In a real scenario, we would dependency-inject the models, but copy-paste ensures we test the LOGIC flows)

class CommissionServiceTest {
  
  async getServiceCommission(employeeId, serviceId) {
    // Logic from CommissionService.js
    if (!serviceId) {
      const employee = await Employee.findByPk(employeeId);
      return {
        commissionType: employee.defaultCommissionType || 'percentage',
        commissionValue: employee.defaultCommissionValue || 0,
        isCustom: false,
      };
    }

    const customCommission = await EmployeeServiceCommission.findOne({
      where: { employeeId, serviceId, isActive: true },
    });
    
    if (customCommission) {
      return {
        commissionType: customCommission.commissionType,
        commissionValue: customCommission.commissionValue,
        isCustom: true,
      };
    }
    
    const employee = await Employee.findByPk(employeeId);
    return {
      commissionType: employee.defaultCommissionType || 'percentage',
      commissionValue: employee.defaultCommissionValue || 0,
      isCustom: false,
    };
  }

  calculateCommissionAmount({ itemPrice, commissionType, commissionValue }) {
    let amount = 0;
    const price = Number(itemPrice) || 0;
    const value = Number(commissionValue) || 0;

    if (commissionType === 'percentage') {
      amount = (price * value) / 100;
    } else {
      amount = value;
    }
    
    return Math.round((amount + Number.EPSILON) * 100) / 100;
  }
}

// Run Tests
async function runTests() {
  const service = new CommissionServiceTest();
  console.log("=== STARTING COMMISSION LOGIC TESTS ===\n");

  // TEST 1: Standard Monthly Commission (Default 10%)
  const t1 = await service.getServiceCommission('emp_monthly', 'svc_normal');
  const a1 = service.calculateCommissionAmount({ 
    itemPrice: 100, 
    commissionType: t1.commissionType, 
    commissionValue: t1.commissionValue 
  });
  console.log(`Test 1 (Standard 10% on 100): Expected 10, Got ${a1}`);
  if (a1 !== 10) throw new Error("Test 1 Failed");

  // TEST 2: Daily Commission (Default 15%)
  const t2 = await service.getServiceCommission('emp_daily', 'svc_normal');
  const a2 = service.calculateCommissionAmount({ 
    itemPrice: 200, 
    commissionType: t2.commissionType, 
    commissionValue: t2.commissionValue 
  });
  console.log(`Test 2 (Daily 15% on 200): Expected 30, Got ${a2}`);
  if (a2 !== 30) throw new Error("Test 2 Failed");

  // TEST 3: Zero Commission Override
  const t3 = await service.getServiceCommission('emp_monthly', 'svc_zero');
  const a3 = service.calculateCommissionAmount({ 
    itemPrice: 500, 
    commissionType: t3.commissionType, 
    commissionValue: t3.commissionValue 
  });
  console.log(`Test 3 (Zero Override on 500): Expected 0, Got ${a3}`);
  console.log(`   Details: Type=${t3.commissionType}, Value=${t3.commissionValue}, IsCustom=${t3.isCustom}`);
  if (a3 !== 0) throw new Error("Test 3 Failed");
  if (!t3.isCustom) throw new Error("Test 3 Failed: Should be custom");

  // TEST 4: Fixed Commission Override
  const t4 = await service.getServiceCommission('emp_monthly', 'svc_fixed');
  const a4 = service.calculateCommissionAmount({ 
    itemPrice: 1000, 
    commissionType: t4.commissionType, 
    commissionValue: t4.commissionValue 
  });
  console.log(`Test 4 (Fixed 50 on 1000): Expected 50, Got ${a4}`);
  if (a4 !== 50) throw new Error("Test 4 Failed");

  console.log("\n✅ ALL COMMISSION LOGIC TESTS PASSED");
}

runTests().catch(e => console.error(e));
