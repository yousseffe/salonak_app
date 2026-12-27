
// Mock dependencies
const mockCommissionService = {
  getServiceCommission: async (empId, svcId) => {
    console.log(`[Mock] getServiceCommission(${empId}, ${svcId})`);
    if (svcId === 'valid-uuid-service') return { commissionType: 'percentage', commissionValue: 10 };
    return { commissionType: 'percentage', commissionValue: 5 }; // Default
  },
  getProductCommission: async (empId, prodId) => {
    console.log(`[Mock] getProductCommission(${empId}, ${prodId})`);
    return { commissionType: 'fixed', commissionValue: 50 };
  },
  calculateCommissionAmount: ({ itemPrice, commissionType, commissionValue }) => {
    console.log(`[Mock] calculateCommissionAmount price=${itemPrice}, type=${commissionType}, value=${commissionValue}`);
    if (commissionType === 'percentage') return (itemPrice * commissionValue) / 100;
    return commissionValue;
  }
};

// Simplified InvoiceService Create Logic for Testing
async function testCreateLogic() {
  console.log("=== Testing Invoice Create Logic ===");
  
  const employee = { id: 'emp-1', name: 'John Doe' };
  
  // Test Case 1: Item with Valid UUID Service ID
  console.log("\n-- Test Case 1: Valid UUID --");
  let item1 = { 
    name: 'Haircut', 
    type: 'service', 
    price: 100, 
    quantity: 1, 
    serviceId: 'valid-uuid-service', // assume this is not UUID format normally, but let's test the regex
    // Wait, regex requires 8-4-4-4-12. 'valid-uuid-service' is NOT a UUID.
    // So logic should fall back to default.
  };
  
  // Actually let's use a real looking UUID
  const realUUID = '12345678-1234-1234-1234-1234567890ab';
  item1.serviceId = realUUID;

  await runLogic(item1, employee);

  // Test Case 2: Item with Custom ID (Non-UUID)
  console.log("\n-- Test Case 2: Custom ID --");
  let item2 = {
    name: 'Custom Service',
    type: 'service',
    price: 200,
    serviceId: 'custom-id-123', // NOT a UUID
  };
  await runLogic(item2, employee);

  // Test Case 3: Item with _id (Frontend specialized)
  console.log("\n-- Test Case 3: _id only --");
  let item3 = {
    name: 'Mongo Service',
    type: 'service',
    price: 150,
    _id: realUUID // Valid UUID in _id
  };
  await runLogic(item3, employee);
  
  // Test Case 4: Product with missing quantity
  console.log("\n-- Test Case 4: Product missing quantity --");
  let item4 = {
    name: 'Gel',
    type: 'product',
    price: 50,
    // quantity missing
    productId: realUUID
  };
  await runLogic(item4, employee);
}

async function runLogic(item, employee) {
  try {
    let itemId = null;
    const originalItemId = item.serviceId || item.productId || item.id || item._id;

    // Validate UUID
    const isUUID = (str) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
    
    if (originalItemId && isUUID(originalItemId)) {
        itemId = originalItemId;
        console.log("  -> Detected Valid UUID:", itemId);
    } else if (originalItemId) {
         console.warn(`  -> WARN: Item ID '${originalItemId}' is not a valid UUID. Using employee default commission.`);
    } else {
        console.log("  -> No ID found.");
    }

    const settings = item.type === 'service' 
        ? await mockCommissionService.getServiceCommission(employee.id, itemId)
        : await mockCommissionService.getProductCommission(employee.id, itemId);

    const totalItemPrice = (item.price || 0) * (item.quantity || 1);
    
    const commissionAmount = mockCommissionService.calculateCommissionAmount({
        itemType: item.type,
        itemPrice: totalItemPrice,
        commissionType: settings.commissionType,
        commissionValue: settings.commissionValue
    });
    
    console.log(`  -> RESULT: Commission Amount = ${commissionAmount}`);
  } catch (err) {
    console.error(`  -> ERROR: ${err.message}`);
  }
}

testCreateLogic();
