/**
 * Commission IPC Handlers
 * 
 * Handles IPC communication for commission-related operations
 */

import { ipcMain } from 'electron';
import commissionService from '../services/commissionService.js';

export function setupCommissionIpc() {
  // Get employee commission settings
  ipcMain.handle('commission:get-settings', async (event, employeeId) => {
    try {
      const settings = await commissionService.getEmployeeCommissionSettings(employeeId);
      return { success: true, data: settings };
    } catch (error) {
      console.error('Error getting commission settings:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Update employee commission settings
  ipcMain.handle('commission:update-settings', async (event, employeeId, data) => {
    try {
      const { Employee } = await import('../models/Employee.js');
      const employee = await Employee.findByPk(employeeId);
      
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      await employee.update(data);
      
      const updatedSettings = await commissionService.getEmployeeCommissionSettings(employeeId);
      return { success: true, data: updatedSettings };
    } catch (error) {
      console.error('Error updating commission settings:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Get service commission for an employee
  ipcMain.handle('commission:get-service-commission', async (event, employeeId, serviceId) => {
    try {
      const commission = await commissionService.getServiceCommission(employeeId, serviceId);
      return { success: true, data: commission };
    } catch (error) {
      console.error('Error getting service commission:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Get all service commissions for an employee
  ipcMain.handle('commission:get-service-commissions', async (event, employeeId) => {
    try {
      const commissions = await commissionService.getEmployeeServiceCommissions(employeeId);
      return { success: true, data: commissions };
    } catch (error) {
      console.error('Error getting service commissions:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Set/update service commission
  ipcMain.handle('commission:set-service-commission', async (event, employeeId, serviceId, data) => {
    try {
      const commission = await commissionService.setServiceCommission(employeeId, serviceId, data);
      return { success: true, data: commission };
    } catch (error) {
      console.error('Error setting service commission:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Delete service commission
  ipcMain.handle('commission:delete-service-commission', async (event, commissionId) => {
    try {
      await commissionService.deleteServiceCommission(commissionId);
      return { success: true };
    } catch (error) {
      console.error('Error deleting service commission:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Get product commission for an employee
  ipcMain.handle('commission:get-product-commission', async (event, employeeId, productId) => {
    try {
      const commission = await commissionService.getProductCommission(employeeId, productId);
      return { success: true, data: commission };
    } catch (error) {
      console.error('Error getting product commission:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Get all product commissions for an employee
  ipcMain.handle('commission:get-product-commissions', async (event, employeeId) => {
    try {
      const commissions = await commissionService.getEmployeeProductCommissions(employeeId);
      return { success: true, data: commissions };
    } catch (error) {
      console.error('Error getting product commissions:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Set/update product commission
  ipcMain.handle('commission:set-product-commission', async (event, employeeId, productId, data) => {
    try {
      const commission = await commissionService.setProductCommission(employeeId, productId, data);
      return { success: true, data: commission };
    } catch (error) {
      console.error('Error setting product commission:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Delete product commission
  ipcMain.handle('commission:delete-product-commission', async (event, commissionId) => {
    try {
      await commissionService.deleteProductCommission(commissionId);
      return { success: true };
    } catch (error) {
      console.error('Error deleting product commission:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Get commission log
  ipcMain.handle('commission:get-log', async (event, filters) => {
    try {
      const logs = await commissionService.getCommissionLog(filters);
      return { success: true, data: logs };
    } catch (error) {
      console.error('Error getting commission log:', error);
      return { success: false, message: error.message };
    }
  });
  
  // Mark commissions as paid
  ipcMain.handle('commission:mark-as-paid', async (event, commissionIds) => {
    try {
      const count = await commissionService.markCommissionsAsPaid(commissionIds);
      return { success: true, data: { count } };
    } catch (error) {
      console.error('Error marking commissions as paid:', error);
      return { success: false, message: error.message };
    }
  });

  // Update commission log (Manual override)
  ipcMain.handle('commission:update-log', async (event, id, data) => {
    try {
      if (!id) throw new Error('ID is required');
      const updated = await commissionService.updateCommissionLog(id, data);
      return { success: true, data: updated };
    } catch (error) {
      console.error('Error updating commission log:', error);
      return { success: false, message: error.message };
    }
  });

  // Delete commission log
  ipcMain.handle('commission:delete-log', async (event, id) => {
    try {
      if (!id) throw new Error('ID is required');
      await commissionService.deleteCommissionLog(id);
      return { success: true };
    } catch (error) {
      console.error('Error deleting commission log:', error);
      return { success: false, message: error.message };
    }
  });
  
  console.log('✅ Commission IPC handlers registered');
}

export default setupCommissionIpc;
