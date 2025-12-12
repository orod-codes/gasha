const express = require('express');
const router = express.Router();
const {
  getTechnologies,
  getTechnology,
  createTechnology,
  updateTechnology,
  deleteTechnology,
} = require('../controllers/technologyController');
const { protect, isSuperAdmin } = require('../middleware/auth');

// Public routes
router.get('/', getTechnologies);
router.get('/:id', getTechnology);

// Protected routes - Super Admin only
router.post('/', protect, isSuperAdmin, createTechnology);
router.put('/:id', protect, isSuperAdmin, updateTechnology);
router.delete('/:id', protect, isSuperAdmin, deleteTechnology);

module.exports = router;













