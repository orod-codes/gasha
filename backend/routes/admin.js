const express = require('express');
const router = express.Router();
const {
  getUsers,
  getUser,
  updateUser,
  deleteUser,
  getAuditLogs,
  getReports,
  deleteAllRequests,
} = require('../controllers/adminController');
const { protect, authorize, isSuperAdmin, isAdmin } = require('../middleware/auth');

// All admin routes require authentication
router.use(protect);

// User management (Admin only)
router.get('/users', isAdmin, getUsers);
router.get('/users/:id', isAdmin, getUser);
router.put('/users/:id', isAdmin, updateUser);
router.delete('/users/:id', isAdmin, deleteUser);

// Audit logs (Super Admin only)
router.get('/audit-logs', isSuperAdmin, getAuditLogs);
// Reports (Super Admin and Department Admins)
router.get('/reports', isAdmin, getReports);
// Delete all requests (Super Admin only)
router.delete('/delete-all-requests', isSuperAdmin, deleteAllRequests);

module.exports = router;


