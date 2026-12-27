/**
 * Run Commission System Migration
 * 
 * This script runs the commission system migration manually.
 * Execute this after updating the models and before starting the app.
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { migrateCommissionSystem } from './migrations/migrate-commission-system.js';
import { connectDatabase } from './config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function runMigration() {
  console.log('');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║   Commission System Migration Script                  ║');
  console.log('║   Salonak Barber System                           ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log('');
  
  try {
    // Connect to database
    console.log('📡 Connecting to database...');
    await connectDatabase();
    console.log('✅ Database connected');
    console.log('');
    
    // Run migration
    const result = await migrateCommissionSystem();
    
    console.log('');
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log('║   Migration Completed Successfully! ✅                 ║');
    console.log('╚════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('Next steps:');
    console.log('1. Restart the application');
    console.log('2. Configure employee commission settings');
    console.log('3. Set custom service/product commissions as needed');
    console.log('');
    
    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('╔════════════════════════════════════════════════════════╗');
    console.error('║   Migration Failed! ❌                                 ║');
    console.error('╚════════════════════════════════════════════════════════╝');
    console.error('');
    console.error('Error:', error.message);
    console.error('');
    console.error('Stack trace:');
    console.error(error.stack);
    console.error('');
    
    process.exit(1);
  }
}

runMigration();
