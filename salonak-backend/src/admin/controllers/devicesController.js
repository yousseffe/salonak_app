import AuthorizedDevice from '../../models/AuthorizedDevice.js';

/**
 * GET /admin/dashboard
 * Show overview stats and recent devices
 */
export const getDashboard = async (req, res) => {
  try {
    const [totalDevices, activeDevices, inactiveDevices, recentDevices] = await Promise.all([
      AuthorizedDevice.countDocuments(),
      AuthorizedDevice.countDocuments({ isActive: true }),
      AuthorizedDevice.countDocuments({ isActive: false }),
      AuthorizedDevice.find().sort({ createdAt: -1 }).limit(5).lean()
    ]);

    const flash = req.session.flash || null;
    delete req.session.flash;

    return res.render('dashboard', {
      title: 'Dashboard',
      adminName: req.session.adminName,
      adminEmail: req.session.adminEmail,
      stats: { totalDevices, activeDevices, inactiveDevices },
      recentDevices,
      flash,
      csrfToken: ''
    });
  } catch (error) {
    console.error('❌ Dashboard error:', error);
    return res.status(500).json({ error: 'Failed to load dashboard.' });
  }
};

/**
 * GET /admin/devices
 * List all devices with pagination
 */
export const getDevices = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;
    const skip = (page - 1) * limit;
    const search = req.query.search || '';
    const filter = req.query.filter || 'all';

    const query = {};
    if (search) {
      query.$or = [
        { clientName: { $regex: search, $options: 'i' } },
        { hardwareId: { $regex: search, $options: 'i' } }
      ];
    }
    if (filter === 'active') query.isActive = true;
    if (filter === 'inactive') query.isActive = false;

    const [devices, total] = await Promise.all([
      AuthorizedDevice.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuthorizedDevice.countDocuments(query)
    ]);

    const totalPages = Math.ceil(total / limit);

    const flash = req.session.flash || null;
    delete req.session.flash;

    return res.render('devices', {
      title: 'Manage Devices',
      adminName: req.session.adminName,
      adminEmail: req.session.adminEmail,
      devices,
      pagination: { page, totalPages, total, limit },
      search,
      filter,
      flash,
      csrfToken: ''
    });
  } catch (error) {
    console.error('❌ Devices list error:', error);
    return res.status(500).json({ error: 'Failed to load devices.' });
  }
};

/**
 * POST /admin/devices/add
 * Add a new authorized device
 */
export const postAddDevice = async (req, res) => {
  const { hardwareId, clientName, notes } = req.body;

  if (!hardwareId || !clientName) {
    req.session.flash = { type: 'error', message: 'Hardware ID and client name are required.' };
    return res.redirect('/admin/devices');
  }

  try {
    const existing = await AuthorizedDevice.findOne({ hardwareId: hardwareId.trim() });
    if (existing) {
      req.session.flash = {
        type: 'error',
        message: `Device with this Hardware ID already exists (${existing.clientName}).`
      };
      return res.redirect('/admin/devices');
    }

    await AuthorizedDevice.create({
      hardwareId: hardwareId.trim(),
      clientName: clientName.trim(),
      notes: notes ? notes.trim() : '',
      isActive: true
    });

    req.session.flash = { type: 'success', message: `Device "${clientName.trim()}" has been added successfully.` };
    return res.redirect('/admin/devices');
  } catch (error) {
    console.error('❌ Add device error:', error);
    req.session.flash = { type: 'error', message: 'Failed to add device. Please try again.' };
    return res.redirect('/admin/devices');
  }
};

/**
 * POST /admin/devices/:id/toggle
 * Activate or deactivate a device
 */
export const postToggleDevice = async (req, res) => {
  try {
    const device = await AuthorizedDevice.findById(req.params.id);
    if (!device) {
      req.session.flash = { type: 'error', message: 'Device not found.' };
      return res.redirect('/admin/devices');
    }

    device.isActive = !device.isActive;
    if (!device.isActive) {
      device.deactivatedAt = new Date();
      device.deactivationReason = req.body.reason || 'Deactivated by admin';
    } else {
      device.deactivatedAt = null;
      device.deactivationReason = '';
    }
    await device.save();

    const statusText = device.isActive ? 'activated' : 'deactivated';
    req.session.flash = {
      type: device.isActive ? 'success' : 'warning',
      message: `Device "${device.clientName}" has been ${statusText}.`
    };
    return res.redirect('/admin/devices');
  } catch (error) {
    console.error('❌ Toggle device error:', error);
    req.session.flash = { type: 'error', message: 'Failed to update device status.' };
    return res.redirect('/admin/devices');
  }
};

/**
 * POST /admin/devices/:id/delete
 * Permanently delete a device
 */
export const postDeleteDevice = async (req, res) => {
  try {
    const device = await AuthorizedDevice.findByIdAndDelete(req.params.id);
    if (!device) {
      req.session.flash = { type: 'error', message: 'Device not found.' };
      return res.redirect('/admin/devices');
    }

    req.session.flash = { type: 'success', message: `Device "${device.clientName}" has been permanently deleted.` };
    return res.redirect('/admin/devices');
  } catch (error) {
    console.error('❌ Delete device error:', error);
    req.session.flash = { type: 'error', message: 'Failed to delete device.' };
    return res.redirect('/admin/devices');
  }
};
