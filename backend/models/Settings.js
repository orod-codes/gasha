const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  // General Settings
  companyName: {
    type: String,
    default: 'INSA Inc.',
  },
  systemEmail: {
    type: String,
    default: 'system@INSA.com',
  },
  timezone: {
    type: String,
    default: 'UTC-5 (Eastern Time)',
  },

  // Notification Settings
  emailNotifications: {
    type: Boolean,
    default: true,
  },
  slaReminders: {
    type: Boolean,
    default: true,
  },
  approvalAlerts: {
    type: Boolean,
    default: true,
  },
  customerUpdates: {
    type: Boolean,
    default: true,
  },

  // SLA Settings
  marketingSLA: {
    type: Number, // hours
    default: 48,
  },
  contractSLA: {
    type: Number, // hours
    default: 72,
  },
  technicalSLA: {
    type: Number, // hours
    default: 48,
  },
  autoEscalateToAdmin: {
    type: Boolean,
    default: true,
  },
  autoEscalateToSuperAdmin: {
    type: Boolean,
    default: true,
  },
  autoAssignBackupStaff: {
    type: Boolean,
    default: false,
  },
  escalationThreshold: {
    type: Number, // percentage (50 = 50% exceeded)
    default: 50,
  },

  // Security Settings
  twoFactorAuth: {
    type: Boolean,
    default: false,
  },
  sessionTimeout: {
    type: Boolean,
    default: true,
  },
  sessionDuration: {
    type: Number, // minutes
    default: 60,
  },
  auditLogging: {
    type: Boolean,
    default: true,
  },

  // Email Configuration
  emailHost: {
    type: String,
    default: 'smtp.gmail.com',
  },
  emailPort: {
    type: Number,
    default: 587,
  },
  emailUser: {
    type: String,
    default: '',
  },
  emailPassword: {
    type: String,
    default: '',
    select: false, // Don't return password by default (use .select('+emailPassword') to include)
  },
  emailFrom: {
    type: String,
    default: '',
  },

  // System Settings (only one document should exist)
  isSystemSettings: {
    type: Boolean,
    default: true,
    unique: true,
  },
}, {
  timestamps: true,
});

// Ensure only one settings document exists
settingsSchema.statics.getSettings = async function() {
  let settings = await this.findOne({ isSystemSettings: true });
  if (!settings) {
    settings = await this.create({ isSystemSettings: true });
  }
  return settings;
};

module.exports = mongoose.model('Settings', settingsSchema);

