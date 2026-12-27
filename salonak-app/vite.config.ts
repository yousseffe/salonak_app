import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import fs from 'fs';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isElectron =true;

  // electron/config/cloud.json (من `npm run setup` في السيرفر) يفعّل الحجوزات
  const cloudFile = path.resolve(__dirname, 'electron/config/cloud.json');
  const cloud = fs.existsSync(cloudFile) ? JSON.parse(fs.readFileSync(cloudFile, 'utf8')) : null;
  
  return {
    define: cloud
      ? {
          'import.meta.env.VITE_BOOKING_API_URL': JSON.stringify(`${cloud.apiUrl.replace(/\/$/, '')}/api`),
          'import.meta.env.VITE_BOOKING_API_KEY': JSON.stringify(cloud.apiKey)
        }
      : {},
    plugins: [
      react(),
      // Custom plugin to handle print API endpoint
      {
        name: 'thermal-print-handler',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (req.url === '/api/print-receipt' && req.method === 'POST') {
              let body = '';
              req.on('data', chunk => { body += chunk.toString(); });
              req.on('end', async () => {
                try {
                  const printRequest = JSON.parse(body);
                  
                  // In development, we can't actually print from the dev server
                  // This is just a mock response. Real printing happens when running in Electron
                  const response = {
                    success: true,
                    printer: 'Mock Printer (Dev Mode)',
                    message: 'Print request received. Actual printing requires Electron environment.'
                  };
                  
                  res.writeHead(200, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify(response));
                  
                  console.log('📄 Print request received (dev mode):', printRequest.invoiceNumber);
                } catch (error) {
                  res.writeHead(500, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({ success: false, error: 'Invalid request' }));
                }
              });
            } else {
              next();
            }
          });
        }
      }
    ],
    // Always use relative paths for Electron to prevent gray screen issues
    base: isElectron ? './' : '/',
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src')
      }
    },
    server: {
      port: 5173,
      strictPort: true
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      // Generate sourcemaps for better debugging in production
      sourcemap: false,
      // Optimize chunk size
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            ui: ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu', '@radix-ui/react-toast'],
            forms: ['react-hook-form', '@hookform/resolvers', 'zod'],
            charts: ['recharts']
          }
        }
      },
      // Improve build performance
      minify: 'esbuild',
      target: 'esnext'
    }
  };
});
