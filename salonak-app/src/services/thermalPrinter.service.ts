/**
 * Thermal Printer Service
 * Handles silent printing requests from the backend
 * 
 * Architecture:
 * Backend → prints invoice → sends HTML via HTTP to Electron
 * Electron HTTP server → calls this service
 * This service → calls window.electronAPI.printReceipt()
 * Electron → creates hidden window → prints silently
 */

// Import type definitions to fix TypeScript errors
import type { ElectronAPI } from '../../electron.d.ts';


export interface PrintRequest {
  html: string;
  invoiceNumber: string;
  printerName?: string;
}

export interface PrintResponse {
  success: boolean;
  printer: string;
  error?: string;
}

class ThermalPrinterService {
  /**
   * Handle print request received from backend
   */
  async handlePrintRequest(request: PrintRequest): Promise<PrintResponse> {
    try {
      console.log('🖨️  Print request received for invoice:', request.invoiceNumber);

      // Check if running in Electron
      if (typeof window === 'undefined' || !window.electronAPI?.printReceipt) {
        console.warn('⚠️  Not running in Electron - printing disabled');
        return {
          success: false,
          printer: 'none',
          error: 'Not running in Electron environment'
        };
      }

      // Call Electron's silent print API
      const result = await window.electronAPI.printReceipt(
        request.html,
        request.printerName || null
      );

      console.log('✅ Print successful:', result.printer);
      return result;
    } catch (error: any) {
      console.error('❌ Print error:', error);
      return {
        success: false,
        printer: 'none',
        error: error.message || 'Unknown print error'
      };
    }
  }

  /**
   * Get available printers
   */
  async getAvailablePrinters() {
    if (typeof window === 'undefined' || !window.electronAPI?.getPrinters) {
      return [];
    }

    try {
      return await window.electronAPI.getPrinters();
    } catch (error) {
      console.error('Failed to get printers:', error);
      return [];
    }
  }
}

export const thermalPrinterService = new ThermalPrinterService();
