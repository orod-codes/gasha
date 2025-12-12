const express = require('express');
const router = express.Router();
const {
  getTestimonials,
  getTestimonial,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
} = require('../controllers/testimonialController');
const { protect, isSuperAdmin } = require('../middleware/auth');

// Public routes
router.get('/', getTestimonials);
router.get('/:id', getTestimonial);

// Protected routes - Super Admin only
router.post('/', protect, isSuperAdmin, createTestimonial);
router.put('/:id', protect, isSuperAdmin, updateTestimonial);
router.delete('/:id', protect, isSuperAdmin, deleteTestimonial);

module.exports = router;













