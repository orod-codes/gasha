const Product = require('../models/Product');
const { createAuditLog } = require('../middleware/auditLog');

// @desc    Get all products
// @route   GET /api/products
// @access  Public (for customer form selection), Admin gets full details
exports.getProducts = async (req, res) => {
  try {
    // If user is authenticated and is admin, return full product details including staff
    const isAdmin = req.user && (
      req.user.role === 'super_admin' ||
      req.user.role.includes('_admin')
    );

    let products;
    if (isAdmin) {
      // For admins, return full product details with populated staff
      products = await Product.find()
        .populate('marketingStaff', 'name email role')
        .populate('contractStaff', 'name email role')
        .populate('technicalStaff', 'name email role')
        .sort({ createdAt: -1 });
    } else {
      // For public/customers, return only basic info
      products = await Product.find()
        .select('name description formFields imageUrl downloadUrl redirectUrl')
        .sort({ createdAt: -1 });
    }

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
exports.getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Create product (Super Admin only)
// @route   POST /api/products
// @access  Private (Super Admin)
exports.createProduct = async (req, res) => {
  try {
    const { name, description, formFields } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Product name is required',
      });
    }

    const product = await Product.create({
      name,
      description,
      formFields: formFields || [],
      createdBy: req.user._id,
    });

    await createAuditLog('product_created', 'product', product._id, req.user, { name }, req);

    res.status(201).json({
      success: true,
      data: product,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Product name already exists',
      });
    }
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private (Super Admin)
exports.updateProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    await createAuditLog('product_updated', 'product', product._id, req.user, req.body, req);

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete product (hard delete - removes from database)
// @route   DELETE /api/products/:id
// @access  Private (Super Admin)
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Hard delete: remove from database
    await Product.findByIdAndDelete(req.params.id);

    await createAuditLog('product_deleted', 'product', product._id, req.user, {}, req);

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Assign staff to product
// @route   PUT /api/products/:id/assign-staff
// @access  Private (Admin - but only Super Admin can assign admins)
exports.assignStaff = async (req, res) => {
  try {
    const { staffType, staffIds } = req.body; // staffType: 'marketing', 'contract', 'technical'

    if (!staffType || !staffIds || !Array.isArray(staffIds)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide staffType and staffIds array',
      });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Check if user is trying to assign admins (only Super Admin can do this)
    if (req.user.role !== 'super_admin' && staffIds.length > 0) {
      const User = require('../models/User');
      const assignedUsers = await User.find({ _id: { $in: staffIds } }).select('role');
      
      // Check if any assigned user is an admin
      const adminRoles = ['marketing_admin', 'contract_admin', 'technical_admin'];
      const hasAdmin = assignedUsers.some(user => adminRoles.includes(user.role));
      
      if (hasAdmin) {
        return res.status(403).json({
          success: false,
          message: 'Only Super Admin can assign admins to products',
        });
      }
    }

    product[`${staffType}Staff`] = staffIds;
    await product.save();

    await createAuditLog('product_staff_assigned', 'product', product._id, req.user, {
      staffType,
      staffIds,
    }, req);

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


