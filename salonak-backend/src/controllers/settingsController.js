import Settings from '../models/Settings.js';

// @desc    Get business settings
// @route   GET /api/settings
// @access  Public
export const getSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    // If no settings exist, create default settings
    if (!settings) {
      settings = await Settings.create({
        businessName: 'Salonak',
        businessNameAr: 'صالونك',
        phone: '+20 123 456 7890',
        email: 'info@example.com',
        address: 'Cairo, Egypt',
        addressAr: 'القاهرة، مصر',
        locationLink: 'https://maps.google.com',
        workingHours: '9:00 AM - 9:00 PM',
        workingHoursAr: '9:00 صباحاً - 9:00 مساءً',
        logoUrl: '/image.png'
      });
    }
    
    res.json({
      success: true,
      data: settings
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching settings',
      error: error.message
    });
  }
};

// @desc    Update business settings
// @route   PUT /api/settings
// @access  Private/Admin
export const updateSettings = async (req, res) => {
  try {
    const {
      businessName,
      businessNameAr,
      phone,
      email,
      address,
      addressAr,
      locationLink,
      facebook,
      instagram,
      whatsapp,
      workingHours,
      workingHoursAr,
      logoUrl
    } = req.body;

    let settings = await Settings.findOne();
    
    if (!settings) {
      // Create new settings if none exist
      settings = await Settings.create(req.body);
    } else {
      // Update existing settings
      const updateData = {};
      
      if (businessName !== undefined) updateData.businessName = businessName;
      if (businessNameAr !== undefined) updateData.businessNameAr = businessNameAr;
      if (phone !== undefined) updateData.phone = phone;
      if (email !== undefined) updateData.email = email;
      if (address !== undefined) updateData.address = address;
      if (addressAr !== undefined) updateData.addressAr = addressAr;
      if (locationLink !== undefined) updateData.locationLink = locationLink;
      if (facebook !== undefined) updateData.facebook = facebook;
      if (instagram !== undefined) updateData.instagram = instagram;
      if (whatsapp !== undefined) updateData.whatsapp = whatsapp;
      if (workingHours !== undefined) updateData.workingHours = workingHours;
      if (workingHoursAr !== undefined) updateData.workingHoursAr = workingHoursAr;
      if (logoUrl !== undefined) updateData.logoUrl = logoUrl;
      
      settings = await Settings.findOneAndUpdate(
        {},
        updateData,
        { new: true, runValidators: true }
      );
    }
    
    res.json({
      success: true,
      message: 'Settings updated successfully',
      data: settings
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating settings',
      error: error.message
    });
  }
};

// @desc    Initialize default settings
// @route   POST /api/settings/initialize
// @access  Private/Admin
export const initializeSettings = async (req, res) => {
  try {
    const existingSettings = await Settings.findOne();
    
    if (existingSettings) {
      return res.status(400).json({
        success: false,
        message: 'Settings already initialized'
      });
    }
    
    const settings = await Settings.create({
      businessName: 'Salonak',
      businessNameAr: 'صالونك',
      phone: '+20 123 456 7890',
      email: 'info@example.com',
      address: 'Cairo, Egypt',
      addressAr: 'القاهرة، مصر',
      locationLink: 'https://maps.google.com',
      workingHours: '9:00 AM - 9:00 PM',
      workingHoursAr: '9:00 صباحاً - 9:00 مساءً',
      logoUrl: '/image.png'
    });
    
    res.status(201).json({
      success: true,
      message: 'Settings initialized successfully',
      data: settings
    });
  } catch (error) {
    console.error('Error initializing settings:', error);
    res.status(500).json({
      success: false,
      message: 'Error initializing settings',
      error: error.message
    });
  }
};
