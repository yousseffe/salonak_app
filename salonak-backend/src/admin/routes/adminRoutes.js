import express from 'express';
import { getLogin, postLogin, postLogout } from '../controllers/adminAuthController.js';
import { getDashboard, getDevices, postAddDevice, postToggleDevice, postDeleteDevice } from '../controllers/devicesController.js';
import { isAdminLoggedIn, isNotLoggedIn } from '../middleware/adminAuth.js';

const router = express.Router();

// ── Authentication Routes ──────────────────────────────────────────────────
router.get('/login', isNotLoggedIn, getLogin);
router.post('/login', isNotLoggedIn, postLogin);
router.post('/logout', isAdminLoggedIn, postLogout);

// Redirect root /admin to dashboard
router.get('/', (req, res) => res.redirect('/admin/dashboard'));

// ── Protected Dashboard & Device Management Routes ─────────────────────────
router.get('/dashboard', isAdminLoggedIn, getDashboard);
router.get('/devices', isAdminLoggedIn, getDevices);
router.post('/devices/add', isAdminLoggedIn, postAddDevice);
router.post('/devices/:id/toggle', isAdminLoggedIn, postToggleDevice);
router.post('/devices/:id/delete', isAdminLoggedIn, postDeleteDevice);

export default router;
