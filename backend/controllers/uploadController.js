const path = require('path');
const fs = require('fs');
const { createAuditLog } = require('../middleware/auditLog');

// @desc    Upload product image
// @route   POST /api/upload/product-image
// @access  Private (Super Admin)
exports.uploadProductImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
      });
    }

    // Get the file URL (relative to public folder)
    const fileUrl = `/uploads/${req.file.filename}`;

    await createAuditLog('file_uploaded', 'upload', null, req.user, {
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
    }, req);

    res.status(200).json({
      success: true,
      data: {
        url: fileUrl,
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload file',
    });
  }
};

// @desc    Delete uploaded file
// @route   DELETE /api/upload/:filename
// @access  Private (Super Admin)
exports.deleteUploadedFile = async (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(__dirname, '../public/uploads', filename);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'File not found',
      });
    }

    // Delete file
    fs.unlinkSync(filePath);

    await createAuditLog('file_deleted', 'upload', null, req.user, {
      filename: filename,
    }, req);

    res.status(200).json({
      success: true,
      message: 'File deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete file',
    });
  }
};














