const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { createAuditLog } = require('../middleware/auditLog');

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// @desc    Register user (Admin only)
// @route   POST /api/auth/register
// @access  Private (Admin)
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, department, productIds } = req.body;
    const currentUser = req.user;

    // Validation
    if (!name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields',
      });
    }

    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already exists',
      });
    }

    // Validate role and department
    const adminRoles = ['marketing_admin', 'contract_admin', 'technical_admin'];
    const staffRoles = ['marketing_staff', 'contract_staff', 'technical_staff'];
    
    if (adminRoles.includes(role) || staffRoles.includes(role)) {
      if (!department) {
        return res.status(400).json({
          success: false,
          message: 'Department is required for this role',
        });
      }
    }

    // Permission checks: Non-super-admin admins can only create staff in their department
    if (currentUser.role !== 'super_admin') {
      // Department admins can only create staff (not other admins)
      if (adminRoles.includes(role)) {
        return res.status(403).json({
          success: false,
          message: 'You can only create staff members, not other admins',
        });
      }

      // Department admins can only create staff in their own department
      if (staffRoles.includes(role)) {
        if (currentUser.department && department !== currentUser.department) {
          return res.status(403).json({
            success: false,
            message: `You can only create staff in the ${currentUser.department} department`,
          });
        }

        // Ensure the role matches the department
        if (department && !role.includes(department)) {
          return res.status(400).json({
            success: false,
            message: `Role must match department. For ${department} department, use ${department}_staff`,
          });
        }
      }
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role,
      department,
      createdBy: req.user._id,
    });

    // Assign products if provided (handled by frontend, but we return the user ID for it)
    // The frontend will handle product assignment after user creation

    // Create audit log
    await createAuditLog('user_created', 'user', user._id, req.user, { role, department, productIds: productIds?.length || 0 }, req);

    res.status(201).json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    // Check for user
    const user = await User.findOne({ email });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is inactive',
      });
    }

    // Create audit log
    await createAuditLog('user_login', 'user', user._id, user, {}, req);

    res.status(200).json({
      success: true,
      token: generateToken(user._id),
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update current user's email and password
// @route   PUT /api/auth/update-account
// @access  Private
exports.updateAccount = async (req, res) => {
  try {
    const { email, currentPassword, newPassword } = req.body;
    const userId = req.user._id;

    // Get user with password
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // If changing password, verify current password
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to change password',
        });
      }

      const isPasswordValid = await user.comparePassword(currentPassword);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Current password is incorrect',
        });
      }

      // Update password
      user.password = newPassword;
    }

    // If changing email, check if email is already taken
    if (email && email !== user.email) {
      const emailExists = await User.findOne({ email, _id: { $ne: userId } });
      if (emailExists) {
        return res.status(400).json({
          success: false,
          message: 'Email is already in use',
        });
      }
      user.email = email;
    }

    await user.save();

    // Create audit log
    await createAuditLog('account_updated', 'user', user._id, req.user, { 
      emailChanged: email && email !== req.user.email,
      passwordChanged: !!newPassword 
    }, req);

    res.status(200).json({
      success: true,
      message: 'Account updated successfully',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


