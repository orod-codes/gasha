const express = require('express');
const router = express.Router();
const { getSettings, updateSettings } = require('../controllers/settingsController');
const { protect, isSuperAdmin } = require('../middleware/auth');

// All settings routes require authentication and super admin role
router.use(protect);
router.use(isSuperAdmin);

router.get('/', getSettings);
router.put('/', updateSettings);

module.exports = router;


