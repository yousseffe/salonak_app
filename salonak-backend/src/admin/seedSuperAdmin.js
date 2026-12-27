import SuperAdmin from '../models/SuperAdmin.js';
import User from '../models/User.js';

/**
 * Creates the two accounts from the environment on first run:
 *  - SUPER_ADMIN_*  → /admin panel (devices: activate / block)
 *  - ADMIN_*        → the website dashboard (services, bookings, settings)
 * Existing accounts are never changed.
 */
export async function seedSuperAdmin() {
  const accounts = [
    { Model: SuperAdmin, prefix: 'SUPER_ADMIN', name: 'Salonak Super Admin', role: 'superadmin' },
    { Model: User, prefix: 'ADMIN', name: 'مدير الصالون', role: 'admin' }
  ];

  for (const { Model, prefix, name, role } of accounts) {
    const email = process.env[`${prefix}_EMAIL`]?.toLowerCase().trim();
    const password = process.env[`${prefix}_PASSWORD`];
    if (!email || !password) continue;

    try {
      if (!(await Model.findOne({ email }))) {
        await Model.create({ email, password, name, role, isActive: true });
        console.log(`🌱 ${prefix} account created`);
      }
    } catch (error) {
      console.error(`❌ Failed to seed ${prefix}:`, error.message);
    }
  }
}
