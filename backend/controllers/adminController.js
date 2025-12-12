const User = require('../models/User');
const Request = require('../models/Request');
const Product = require('../models/Product');
const AuditLog = require('../models/AuditLog');
const { createAuditLog } = require('../middleware/auditLog');

// @desc    Get all users (filtered by role/department)
// @route   GET /api/admin/users
// @access  Private (Admin)
exports.getUsers = async (req, res) => {
  try {
    const { role, department } = req.query;
    const user = req.user;

    let query = {};

    // Super admin can see all users
    if (user.role !== 'super_admin') {
      // Department admins can only see users in their department
      if (user.department) {
        query.department = user.department;
        query.role = { $in: [`${user.department}_admin`, `${user.department}_staff`] };
      }
    }

    if (role) {
      query.role = role;
    }
    if (department) {
      query.department = department;
    }

    // No need to filter by isActive since we use hard deletes
    
    const users = await User.find(query)
      .select('-password')
      .populate({
        path: 'createdBy',
        select: 'name email',
        options: { lean: true }
      })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get single user
// @route   GET /api/admin/users/:id
// @access  Private (Admin)
exports.getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password')
      .populate('createdBy', 'name email');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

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

// @desc    Update user
// @route   PUT /api/admin/users/:id
// @access  Private (Admin)
exports.updateUser = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    await createAuditLog('user_updated', 'user', user._id, req.user, req.body, req);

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

// @desc    Delete user (hard delete - removes from database and all system references)
// @route   DELETE /api/admin/users/:id
// @access  Private (Admin)
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Prevent deleting super admin
    if (user.role === 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot delete super admin',
      });
    }

    const userId = user._id;
    const Product = require('../models/Product');
    const Request = require('../models/Request');
    const Notification = require('../models/Notification');
    const AuditLog = require('../models/AuditLog');

    // 1. Remove user from all product assignments
    await Product.updateMany(
      {},
      {
        $pull: {
          marketingStaff: userId,
          contractStaff: userId,
          technicalStaff: userId,
        },
      }
    );

    // 2. Remove user from all Requests (assigned staff and decision makers)
    // Remove assigned staff references
    await Request.updateMany(
      { assignedMarketingStaff: userId },
      { $unset: { assignedMarketingStaff: '' } }
    );
    await Request.updateMany(
      { assignedContractStaff: userId },
      { $unset: { assignedContractStaff: '' } }
    );
    await Request.updateMany(
      { assignedTechnicalStaff: userId },
      { $unset: { assignedTechnicalStaff: '' } }
    );

    // Remove user from decision fields in Requests
    await Request.updateMany(
      { 'marketingDecision.decidedBy': userId },
      { $set: { 'marketingDecision.decidedBy': null } }
    );
    await Request.updateMany(
      { 'contractDecision.decidedBy': userId },
      { $set: { 'contractDecision.decidedBy': null } }
    );
    await Request.updateMany(
      { 'technicalDecision.completedBy': userId },
      { $set: { 'technicalDecision.completedBy': null } }
    );

    // 3. Delete all notifications for this user
    await Notification.deleteMany({ user: userId });

    // 4. Delete notifications sent by this user (fromUser)
    await Notification.deleteMany({ fromUser: userId });

    // 5. Update AuditLogs - set performedBy to null (keep logs for history but remove user reference)
    await AuditLog.updateMany(
      { performedBy: userId },
      {
        $set: {
          performedBy: null,
          performedByRole: user.role, // Keep role for reference
        },
      }
    );

    // 6. Update Users that have this user as createdBy
    await User.updateMany(
      { createdBy: userId },
      {
        $unset: {
          createdBy: '',
        },
      }
    );

    // 7. Finally, hard delete the user from database
    await User.findByIdAndDelete(userId);

    await createAuditLog('user_deleted', 'user', userId, req.user, {
      deletedUserName: user.name,
      deletedUserEmail: user.email,
      deletedUserRole: user.role,
    }, req);

    res.status(200).json({
      success: true,
      message: 'User deleted successfully from entire system',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get audit logs
// @route   GET /api/admin/audit-logs
// @access  Private (Super Admin)
exports.getAuditLogs = async (req, res) => {
  try {
    const { entityType, entityId, performedBy, startDate, endDate } = req.query;

    let query = {};

    if (entityType) {
      query.entityType = entityType;
    }
    if (entityId) {
      query.entityId = entityId;
    }
    if (performedBy) {
      query.performedBy = performedBy;
    }
    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(startDate);
      if (endDate) query.timestamp.$lte = new Date(endDate);
    }

    const logs = await AuditLog.find(query)
      .populate('performedBy', 'name email role')
      .sort({ timestamp: -1 })
      .limit(1000);

    res.status(200).json({
      success: true,
      count: logs.length,
      data: logs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get reports/statistics
// @route   GET /api/admin/reports
// @access  Private (Super Admin and Department Admins)
exports.getReports = async (req, res) => {
  try {
    const { productId, startDate, endDate, staffId } = req.query;
    const user = req.user;

    let query = {};

    // For department admins, filter by their department
    if (user.role !== 'super_admin' && user.department) {
      const department = user.department;
      // Filter requests that have been in this department
      query.$or = [
        { currentStage: department },
        { status: { $regex: `^${department}_` } },
        { [`assigned${department.charAt(0).toUpperCase() + department.slice(1)}Staff`]: { $ne: null } },
        { [`${department}Decision`]: { $exists: true } }
      ];
    }

    if (productId) {
      query.product = productId;
    }
    if (startDate || endDate) {
      query.submittedAt = {};
      if (startDate) query.submittedAt.$gte = new Date(startDate);
      if (endDate) query.submittedAt.$lte = new Date(endDate);
    }

    const requests = await Request.find(query)
      .populate('product', 'name')
      .populate('assignedMarketingStaff', 'name email')
      .populate('assignedContractStaff', 'name email')
      .populate('assignedTechnicalStaff', 'name email')
      .sort({ submittedAt: -1 });

    // Calculate statistics
    const totalRequests = requests.length;
    const completedRequests = requests.filter(r => r.status === 'technical_completed').length;
    const rejectedRequests = requests.filter(r => 
      r.status.includes('rejected')
    ).length;
    const inProgressRequests = totalRequests - completedRequests - rejectedRequests;

    const byStage = {
      marketing: requests.filter(r => r.currentStage === 'marketing').length,
      contract: requests.filter(r => r.currentStage === 'contract').length,
      technical: requests.filter(r => r.currentStage === 'technical').length,
      completed: requests.filter(r => r.currentStage === 'completed').length,
    };

    const byProduct = {};
    const byDepartment = {
      marketing: 0,
      contract: 0,
      technical: 0,
    };

    // Calculate average processing times
    const completedWithTimes = requests.filter(r => {
      if (r.status !== 'technical_completed' || !r.submittedAt) return false;
      // Use completedAt from technicalDecision if available, otherwise use completedAt field
      const completedAt = r.technicalDecision?.completedAt || r.completedAt || r.updatedAt;
      return completedAt && new Date(completedAt) > new Date(r.submittedAt);
    });
    
    let totalProcessingTime = 0;
    completedWithTimes.forEach(r => {
      const completedAt = r.technicalDecision?.completedAt || r.completedAt || r.updatedAt;
      const processingTime = (new Date(completedAt) - new Date(r.submittedAt)) / (1000 * 60 * 60 * 24); // days
      if (processingTime > 0) {
        totalProcessingTime += processingTime;
      }
    });
    const avgProcessingTime = completedWithTimes.length > 0 
      ? (totalProcessingTime / completedWithTimes.length).toFixed(1) 
      : '0';

    // Requests over time (last 30 days)
    const requestsOverTime = [];
    const now = new Date();
    now.setHours(0, 0, 0, 0); // Normalize to start of day
    
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const count = requests.filter(r => {
        if (!r.submittedAt) return false;
        const submitted = new Date(r.submittedAt);
        submitted.setHours(0, 0, 0, 0); // Normalize to start of day
        return submitted >= date && submitted < nextDate;
      }).length;
      
      requestsOverTime.push({
        date: date.toISOString().split('T')[0],
        count,
      });
    }

    // Staff performance
    const staffPerformance = {
      marketing: {},
      contract: {},
      technical: {},
    };

    requests.forEach(request => {
      // Marketing staff
      if (request.assignedMarketingStaff) {
        // Handle both populated objects and ObjectIds
        let staffId;
        let staffObj;
        if (request.assignedMarketingStaff._id) {
          staffId = request.assignedMarketingStaff._id.toString();
          staffObj = request.assignedMarketingStaff;
        } else {
          staffId = request.assignedMarketingStaff.toString();
          staffObj = request.assignedMarketingStaff;
        }
        
        if (!staffPerformance.marketing[staffId]) {
          staffPerformance.marketing[staffId] = {
            staff: staffObj,
            total: 0,
            approved: 0,
            rejected: 0,
          };
        }
        staffPerformance.marketing[staffId].total++;
        if (request.status === 'marketing_approved') staffPerformance.marketing[staffId].approved++;
        if (request.status === 'marketing_rejected') staffPerformance.marketing[staffId].rejected++;
        byDepartment.marketing++;
      }

      // Contract staff
      if (request.assignedContractStaff) {
        // Handle both populated objects and ObjectIds
        let staffId;
        let staffObj;
        if (request.assignedContractStaff._id) {
          staffId = request.assignedContractStaff._id.toString();
          staffObj = request.assignedContractStaff;
        } else {
          staffId = request.assignedContractStaff.toString();
          staffObj = request.assignedContractStaff;
        }
        
        if (!staffPerformance.contract[staffId]) {
          staffPerformance.contract[staffId] = {
            staff: staffObj,
            total: 0,
            approved: 0,
            rejected: 0,
          };
        }
        staffPerformance.contract[staffId].total++;
        if (request.status === 'contract_approved') staffPerformance.contract[staffId].approved++;
        if (request.status === 'contract_rejected') staffPerformance.contract[staffId].rejected++;
        byDepartment.contract++;
      }

      // Technical staff
      if (request.assignedTechnicalStaff) {
        // Handle both populated objects and ObjectIds
        let staffId;
        let staffObj;
        if (request.assignedTechnicalStaff._id) {
          staffId = request.assignedTechnicalStaff._id.toString();
          staffObj = request.assignedTechnicalStaff;
        } else {
          staffId = request.assignedTechnicalStaff.toString();
          staffObj = request.assignedTechnicalStaff;
        }
        
        if (!staffPerformance.technical[staffId]) {
          staffPerformance.technical[staffId] = {
            staff: staffObj,
            total: 0,
            completed: 0,
            rejected: 0,
          };
        }
        staffPerformance.technical[staffId].total++;
        if (request.status === 'technical_completed') staffPerformance.technical[staffId].completed++;
        if (request.status === 'technical_rejected') staffPerformance.technical[staffId].rejected++;
        byDepartment.technical++;
      }

      // By product
      if (request.product) {
        const productName = request.product.name || 'Unknown';
        byProduct[productName] = (byProduct[productName] || 0) + 1;
      }
    });

    // Convert staff performance to arrays
    const staffPerformanceArray = {
      marketing: Object.values(staffPerformance.marketing)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10),
      contract: Object.values(staffPerformance.contract)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10),
      technical: Object.values(staffPerformance.technical)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10),
    };

    // Status breakdown
    const byStatus = {
      submitted: requests.filter(r => r.status === 'submitted').length,
      marketing_pending: requests.filter(r => r.status === 'marketing_pending').length,
      marketing_approved: requests.filter(r => r.status === 'marketing_approved').length,
      marketing_rejected: requests.filter(r => r.status === 'marketing_rejected').length,
      contract_approved: requests.filter(r => r.status === 'contract_approved').length,
      contract_rejected: requests.filter(r => r.status === 'contract_rejected').length,
      technical_completed: requests.filter(r => r.status === 'technical_completed').length,
      technical_rejected: requests.filter(r => r.status === 'technical_rejected').length,
    };

    res.status(200).json({
      success: true,
      data: {
        totalRequests,
        completedRequests,
        rejectedRequests,
        inProgressRequests,
        completionRate: totalRequests > 0 ? (completedRequests / totalRequests * 100).toFixed(2) : 0,
        avgProcessingTime,
        byStage,
        byStatus,
        byProduct,
        byDepartment,
        requestsOverTime,
        staffPerformance: staffPerformanceArray,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete all requests (Super Admin only)
// @route   DELETE /api/admin/delete-all-requests
// @access  Private (Super Admin)
exports.deleteAllRequests = async (req, res) => {
  try {
    const user = req.user;

    // Only super admin can delete all requests
    if (user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Super Admin can delete all requests',
      });
    }

    const Request = require('../models/Request');
    const Notification = require('../models/Notification');

    // Get count before deletion
    const requestCount = await Request.countDocuments();

    // Delete all requests
    await Request.deleteMany({});

    // Delete all notifications related to requests
    await Notification.deleteMany({ request: { $exists: true } });

    // Create audit log for this action
    await createAuditLog('delete_all_requests', 'request', null, req.user, {
      deletedCount: requestCount,
    }, req);

    res.status(200).json({
      success: true,
      message: `Successfully deleted ${requestCount} requests`,
      data: {
        deletedCount: requestCount,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


