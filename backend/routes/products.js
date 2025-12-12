const express = require('express');
const router = express.Router();
const {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  assignStaff,
} = require('../controllers/productController');
const { protect, authorize, isSuperAdmin } = require('../middleware/auth');

router.get('/', getProducts);
router.get('/:id', getProduct);

// Protected routes
router.post('/', protect, isSuperAdmin, createProduct);
router.put('/:id', protect, isSuperAdmin, updateProduct);
router.delete('/:id', protect, isSuperAdmin, deleteProduct);
router.put('/:id/assign-staff', protect, authorize('super_admin', 'marketing_admin', 'contract_admin', 'technical_admin'), assignStaff);

module.exports = router;


