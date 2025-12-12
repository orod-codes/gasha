const express = require('express');
const router = express.Router();
const {
  getStats,
  getStat,
  createStat,
  updateStat,
  deleteStat,
} = require('../controllers/statController');
const { protect, isSuperAdmin } = require('../middleware/auth');

// Public routes
router.get('/', getStats);
router.get('/:id', getStat);

// Protected routes - Super Admin only
router.post('/', protect, isSuperAdmin, createStat);
router.put('/:id', protect, isSuperAdmin, updateStat);
router.delete('/:id', protect, isSuperAdmin, deleteStat);

module.exports = router;













