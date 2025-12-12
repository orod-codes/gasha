const express = require('express');
const multer = require('multer');
const router = express.Router();
const upload = require('../middleware/upload');
const { uploadProductImage, deleteUploadedFile } = require('../controllers/uploadController');
const { protect, isSuperAdmin } = require('../middleware/auth');

// Error handling middleware for multer
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File size too large. Maximum size is 5MB.',
      });
    }
    return res.status(400).json({
      success: false,
      message: err.message || 'File upload error',
    });
  }
  if (err) {
    return res.status(400).json({
      success: false,
      message: err.message || 'File upload error',
    });
  }
  next();
};

// Upload product image
router.post('/product-image', protect, isSuperAdmin, upload.single('image'), handleUploadError, uploadProductImage);

// Delete uploaded file
router.delete('/:filename', protect, isSuperAdmin, deleteUploadedFile);

module.exports = router;

