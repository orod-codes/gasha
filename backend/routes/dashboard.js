const express = require('express');
const router = express.Router();
const {
  getSuperAdminDashboard,
  getAdminDashboard,
  getStaffDashboard,
} = require('../controllers/dashboardController');
const { protect, isSuperAdmin, isAdmin, authorize } = require('../middleware/auth');

// All dashboard routes require authentication
router.use(protect);

// Super Admin Dashboard
router.get('/super-admin', isSuperAdmin, getSuperAdminDashboard);

// Admin Dashboard (Marketing/Contract/Technical Admin)
router.get('/admin', isAdmin, getAdminDashboard);

// Staff Dashboard (Marketing/Contract/Technical Staff)
router.get('/staff', authorize('marketing_staff', 'contract_staff', 'technical_staff'), getStaffDashboard);

module.exports = router;

