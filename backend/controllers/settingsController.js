const Settings = require('../models/Settings');

// @desc    Get system settings
// @route   GET /api/settings
// @access  Private (Super Admin)
exports.getSettings = async (req, res) => {
  try {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Super Admin can access settings',
      });
    }

    // Get settings with password field included
    const settings = await Settings.findOne({ isSystemSettings: true }).select('+emailPassword');
    
    if (!settings) {
      // Create default settings if none exist
      const newSettings = await Settings.create({ isSystemSettings: true });
      return res.status(200).json({
        success: true,
        data: newSettings,
      });
    }

    res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update system settings
// @route   PUT /api/settings
// @access  Private (Super Admin)
exports.updateSettings = async (req, res) => {
  try {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Super Admin can update settings',
      });
    }

    // Get settings with password field included for updates
    let settings = await Settings.findOne({ isSystemSettings: true }).select('+emailPassword');
    
    if (!settings) {
      settings = await Settings.create({ isSystemSettings: true });
    }

    // Update all provided fields
    const updateFields = [
      'companyName',
      'systemEmail',
      'timezone',
      'emailNotifications',
      'slaReminders',
      'approvalAlerts',
      'customerUpdates',
      'marketingSLA',
      'contractSLA',
      'technicalSLA',
      'autoEscalateToAdmin',
      'autoEscalateToSuperAdmin',
      'autoAssignBackupStaff',
      'escalationThreshold',
      'twoFactorAuth',
      'sessionTimeout',
      'sessionDuration',
      'auditLogging',
      'emailHost',
      'emailPort',
      'emailUser',
      'emailPassword',
      'emailFrom',
    ];

    updateFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        // Special handling for password - only update if a new value is provided (not empty)
        if (field === 'emailPassword') {
          if (req.body[field] && req.body[field].trim() !== '') {
            settings[field] = req.body[field];
          }
          // If empty, don't update (keep existing password)
        } else {
          settings[field] = req.body[field];
        }
      }
    });

    await settings.save();

    res.status(200).json({
      success: true,
      message: 'Settings updated successfully',
      data: settings,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

