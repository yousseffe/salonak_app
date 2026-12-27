import { ipcMain } from 'electron';
// Placeholder for acknowledgment service import

export function registerAcknowledgmentIpc() {
  ipcMain.handle('acknowledgment:create', async (event, employeeId, signature, ipAddress) => {
    // return await acknowledgmentService.create(employeeId, signature, ipAddress);
    return null; // Placeholder
  });
  
  ipcMain.handle('acknowledgment:getByEmployee', async (event, employeeId) => {
     // return await acknowledgmentService.getByEmployee(employeeId);
     return null;
  });

  ipcMain.handle('acknowledgment:getHistory', async (event, employeeId) => {
     return [];
  });

  ipcMain.handle('acknowledgment:getAllStatus', async () => {
    return [];
  });

  ipcMain.handle('acknowledgment:hasAcknowledged', async (event, employeeId) => {
    return false;
  });
}
