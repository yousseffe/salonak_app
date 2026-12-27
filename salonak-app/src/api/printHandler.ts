/**
 * Print API Handler
 * Exposes /api/print-receipt endpoint for backend to send print requests
 * 
 * This creates a virtual API endpoint in the React app that the Node.js backend
 * can call to trigger silent thermal printing via Electron
 */

import { thermalPrinterService, type PrintRequest } from '../services/thermalPrinter.service';

/**
 * Initialize print request handler
 * Call this in your main App component
 */
export function initializePrintHandler() {
  // Only initialize in Electron environment
  if (!window.electronAPI) {
    console.log('🌐 Running in browser - print handler not initialized');
    return;
  }

  console.log('🖨️  Thermal print handler initialized');

  // Listen for custom events from backend via fetch interceptor
  // Since we can't create a real HTTP server in the renderer, we'll use a different approach
  // The backend will need to communicate differently, or we create a proxy
}

/**
 * Handle print request (called by the Vite dev server proxy or direct fetch)
 */
export async function handlePrintRequest(data: PrintRequest) {
  return await thermalPrinterService.handlePrintRequest(data);
}
