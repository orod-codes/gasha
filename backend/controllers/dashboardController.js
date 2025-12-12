const Request = require('../models/Request');
const User = require('../models/User');
const Product = require('../models/Product');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { getUnreadCount } = require('../services/notificationService');

// @desc    Get Super Admin Dashboard
// @route   GET /api/dashboard/super-admin
// @access  Private (Super Admin)
exports.getSuperAdminDashboard = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    // Date filter
    let dateFilter = {};
    if (startDate || endDate) {
      dateFilter.submittedAt = {};
      if (startDate) dateFilter.submittedAt.$gte = new Date(startDate);
      if (endDate) dateFilter.submittedAt.$lte = new Date(endDate);
    }

    // Total requests
    const totalRequests = await Request.countDocuments(dateFilter);

    // Requests by status
    const requestsByStatus = await Request.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Requests by stage
    const requestsByStage = await Request.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$currentStage',
          count: { $sum: 1 }
        }
      }
    ]);

    // Requests by product
    const requestsByProduct = await Request.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$product',
          count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'productDetails'
        }
      },
      {
        $unwind: '$productDetails'
      },
      {
        $project: {
          productName: '$productDetails.name',
          count: 1
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Completion statistics
    const completedRequests = await Request.countDocuments({
      ...dateFilter,
      status: 'technical_completed'
    });
    const rejectedRequests = await Request.countDocuments({
      ...dateFilter,
      status: { $in: ['marketing_rejected', 'contract_rejected', 'technical_rejected'] }
    });
    const inProgressRequests = totalRequests - completedRequests - rejectedRequests;

    // Staff statistics
    const staffCount = await User.countDocuments({
      role: { $in: ['marketing_staff', 'contract_staff', 'technical_staff'] }
    });

    const adminCount = await User.countDocuments({
      role: { $in: ['marketing_admin', 'contract_admin', 'technical_admin'] }
    });

    // Recent requests (last 10)
    const recentRequests = await Request.find(dateFilter)
      .populate('product', 'name')
      .populate('assignedMarketingStaff', 'name email')
      .populate('assignedContractStaff', 'name email')
      .populate('assignedTechnicalStaff', 'name email')
      .sort({ submittedAt: -1 })
      .limit(10)
      .select('requestId customerName customerEmail status currentStage submittedAt product');

    // Recent activity (audit logs)
    const recentActivity = await AuditLog.find()
      .populate('performedBy', 'name email role')
      .populate('entityId')
      .sort({ timestamp: -1 })
      .limit(20)
      .select('action entityType performedBy timestamp details');

    // Requests over time (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const requestsOverTime = await Request.aggregate([
      {
        $match: {
          ...dateFilter,
          submittedAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$submittedAt' },
            month: { $month: '$submittedAt' },
            day: { $dayOfMonth: '$submittedAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    // Staff performance
    const staffPerformance = await Request.aggregate([
      { $match: dateFilter },
      {
        $facet: {
          marketing: [
            {
              $match: { assignedMarketingStaff: { $ne: null } }
            },
            {
              $group: {
                _id: '$assignedMarketingStaff',
                total: { $sum: 1 },
                approved: {
                  $sum: { $cond: [{ $eq: ['$status', 'marketing_approved'] }, 1, 0] }
                },
                rejected: {
                  $sum: { $cond: [{ $eq: ['$status', 'marketing_rejected'] }, 1, 0] }
                }
              }
            },
            { $limit: 10 }
          ],
          contract: [
            {
              $match: { assignedContractStaff: { $ne: null } }
            },
            {
              $group: {
                _id: '$assignedContractStaff',
                total: { $sum: 1 },
                approved: {
                  $sum: { $cond: [{ $eq: ['$status', 'contract_approved'] }, 1, 0] }
                },
                rejected: {
                  $sum: { $cond: [{ $eq: ['$status', 'contract_rejected'] }, 1, 0] }
                }
              }
            },
            { $limit: 10 }
          ],
          technical: [
            {
              $match: { assignedTechnicalStaff: { $ne: null } }
            },
            {
              $group: {
                _id: '$assignedTechnicalStaff',
                total: { $sum: 1 },
                completed: {
                  $sum: { $cond: [{ $eq: ['$status', 'technical_completed'] }, 1, 0] }
                }
              }
            },
            { $limit: 10 }
          ]
        }
      }
    ]);

    // Populate staff names
    const marketingStaffIds = staffPerformance[0].marketing.map(s => s._id);
    const contractStaffIds = staffPerformance[0].contract.map(s => s._id);
    const technicalStaffIds = staffPerformance[0].technical.map(s => s._id);
    
    const allStaffIds = [...marketingStaffIds, ...contractStaffIds, ...technicalStaffIds];
    const staffDetails = await User.find({ _id: { $in: allStaffIds } })
      .select('_id name email role department');
    
    const staffMap = {};
    staffDetails.forEach(staff => {
      staffMap[staff._id.toString()] = staff;
    });

    // Format staff performance
    const formatStaffPerformance = (performance, type) => {
      return performance.map(s => ({
        staff: staffMap[s._id.toString()] || { _id: s._id },
        total: s.total,
        approved: s.approved || 0,
        rejected: s.rejected || 0,
        completed: s.completed || 0,
        type
      }));
    };

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalRequests,
          completedRequests,
          rejectedRequests,
          inProgressRequests,
          completionRate: totalRequests > 0 
            ? ((completedRequests / totalRequests) * 100).toFixed(2) 
            : 0,
          staffCount,
          adminCount,
        },
        requestsByStatus: requestsByStatus.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        requestsByStage: requestsByStage.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        requestsByProduct,
        requestsOverTime,
        staffPerformance: {
          marketing: formatStaffPerformance(staffPerformance[0].marketing, 'marketing'),
          contract: formatStaffPerformance(staffPerformance[0].contract, 'contract'),
          technical: formatStaffPerformance(staffPerformance[0].technical, 'technical'),
        },
        recentRequests,
        recentActivity,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get Admin Dashboard (Marketing/Contract/Technical)
// @route   GET /api/dashboard/admin
// @access  Private (Admin)
exports.getAdminDashboard = async (req, res) => {
  try {
    const user = req.user;
    const { startDate, endDate } = req.query;
    
    // Determine department
    const department = user.department;
    let stage = null;
    let staffRole = null;
    let assignedField = null;

    if (department === 'marketing') {
      stage = 'marketing';
      staffRole = 'marketing_staff';
      assignedField = 'assignedMarketingStaff';
    } else if (department === 'contract') {
      stage = 'contract';
      staffRole = 'contract_staff';
      assignedField = 'assignedContractStaff';
    } else if (department === 'technical') {
      stage = 'technical';
      staffRole = 'technical_staff';
      assignedField = 'assignedTechnicalStaff';
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid admin role',
      });
    }

    // Date filter
    let dateFilter = {};
    if (startDate || endDate) {
      dateFilter.submittedAt = {};
      if (startDate) dateFilter.submittedAt.$gte = new Date(startDate);
      if (endDate) dateFilter.submittedAt.$lte = new Date(endDate);
    }

    // Department requests - include ALL requests that have been in this department
    // This includes: currently in stage, approved/rejected by department, or assigned to department staff
    const departmentFilter = {
      ...dateFilter,
      $or: [
        { currentStage: stage }, // Currently in this stage
        { status: { $regex: `^${stage}_` } }, // Has department status (approved/rejected/pending)
        { [assignedField]: { $ne: null } }, // Was assigned to department staff
        { [`${stage}Decision`]: { $exists: true } } // Has department decision (even if moved on)
      ]
    };
    
    // Count ALL requests that have been in this department
    const totalRequests = await Request.countDocuments(departmentFilter);

    // Requests by status in this department
    const requestsByStatus = await Request.aggregate([
      { $match: departmentFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Available vs assigned requests (only for requests currently in this stage)
    const availableField = `isAvailableFor${stage.charAt(0).toUpperCase() + stage.slice(1)}`;
    const currentStageFilter = { ...dateFilter, currentStage: stage };
    const availableRequests = await Request.countDocuments({
      ...currentStageFilter,
      [availableField]: true,
      [assignedField]: null,
    });

    const assignedRequests = await Request.countDocuments({
      ...currentStageFilter,
      [assignedField]: { $ne: null },
    });

    // Get all staff in this department
    const departmentStaff = await User.find({
      role: staffRole,
      department: department,
    }).select('_id name email');

    // Staff performance - count all requests assigned to staff in this department
    const staffPerformanceFilter = {
      ...dateFilter,
      [assignedField]: { $ne: null },
      $or: [
        { currentStage: stage },
        { status: { $regex: `^${stage}_` } }
      ]
    };
    const staffPerformance = await Request.aggregate([
      { $match: staffPerformanceFilter },
      {
        $group: {
          _id: `$${assignedField}`,
          total: { $sum: 1 },
          approved: {
            $sum: {
              $cond: [
                {
                  $in: [
                    '$status',
                    department === 'marketing' 
                      ? ['marketing_approved']
                      : department === 'contract'
                      ? ['contract_approved']
                      : ['technical_completed']
                  ]
                },
                1,
                0
              ]
            }
          },
          rejected: {
            $sum: {
              $cond: [
                {
                  $in: [
                    '$status',
                    [
                      `${department}_rejected`
                    ]
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      },
      { $sort: { total: -1 } }
    ]);

    // Map staff details
    const staffMap = {};
    departmentStaff.forEach(staff => {
      staffMap[staff._id.toString()] = staff;
    });

    const formattedStaffPerformance = staffPerformance.map(s => ({
      staff: staffMap[s._id.toString()] || { _id: s._id },
      total: s.total,
      approved: s.approved,
      rejected: s.rejected,
    }));

    // Recent requests in department - ALL requests that have been in this department
    const recentRequests = await Request.find(departmentFilter)
      .populate('product', 'name')
      .populate(assignedField, 'name email')
      .populate('marketingDecision.decidedBy', 'name email')
      .populate('contractDecision.decidedBy', 'name email')
      .populate('technicalDecision.completedBy', 'name email')
      .sort({ submittedAt: -1 })
      .limit(50) // Get more to show all activity
      .select(`requestId customerName customerEmail status currentStage submittedAt product ${assignedField} marketingDecision contractDecision technicalDecision`);

    // Requests by product in this department - ALL requests
    const requestsByProduct = await Request.aggregate([
      { $match: departmentFilter },
      {
        $group: {
          _id: '$product',
          count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'productDetails'
        }
      },
      {
        $unwind: '$productDetails'
      },
      {
        $project: {
          productName: '$productDetails.name',
          count: 1
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Requests over time (last 30 days) - ALL requests in department
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const requestsOverTimeFilter = {
      ...departmentFilter,
      submittedAt: { $gte: thirtyDaysAgo }
    };
    
    const requestsOverTime = await Request.aggregate([
      {
        $match: requestsOverTimeFilter
      },
      {
        $group: {
          _id: {
            year: { $year: '$submittedAt' },
            month: { $month: '$submittedAt' },
            day: { $dayOfMonth: '$submittedAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        department,
        overview: {
          totalRequests,
          availableRequests,
          assignedRequests,
          staffCount: departmentStaff.length,
        },
        requestsByStatus: requestsByStatus.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        requestsByProduct,
        requestsOverTime,
        staffPerformance: formattedStaffPerformance,
        recentRequests,
        departmentStaff,
        // Add summary counts for all requests in department
        summary: {
          totalInDepartment: totalRequests,
          approved: (requestsByStatus.find((r) => r._id === `${stage}_approved`) || {}).count || 0,
          rejected: (requestsByStatus.find((r) => r._id === `${stage}_rejected`) || {}).count || 0,
          pending: (requestsByStatus.find((r) => r._id === `${stage}_pending`) || {}).count || 
                   (requestsByStatus.find((r) => r._id === 'submitted') || {}).count || 0,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get Staff Dashboard
// @route   GET /api/dashboard/staff
// @access  Private (Staff)
exports.getStaffDashboard = async (req, res) => {
  try {
    const user = req.user;
    const { startDate, endDate } = req.query;

    // Determine department and fields
    let stage = null;
    let assignedField = null;
    let availableField = null;

    if (user.role === 'marketing_staff') {
      stage = 'marketing';
      assignedField = 'assignedMarketingStaff';
      availableField = 'isAvailableForMarketing';
    } else if (user.role === 'contract_staff') {
      stage = 'contract';
      assignedField = 'assignedContractStaff';
      availableField = 'isAvailableForContract';
    } else if (user.role === 'technical_staff') {
      stage = 'technical';
      assignedField = 'assignedTechnicalStaff';
      availableField = 'isAvailableForTechnical';
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid staff role',
      });
    }

    // Date filter
    let dateFilter = {};
    if (startDate || endDate) {
      dateFilter.submittedAt = {};
      if (startDate) dateFilter.submittedAt.$gte = new Date(startDate);
      if (endDate) dateFilter.submittedAt.$lte = new Date(endDate);
    }

    // My assigned requests
    const myAssignedRequests = await Request.find({
      ...dateFilter,
      [assignedField]: user._id,
      currentStage: stage,
    })
      .populate('product', 'name')
      .sort({ submittedAt: -1 })
      .select(`requestId customerName customerEmail status currentStage submittedAt product ${assignedField}`);

    // Available requests (not yet claimed)
    const availableRequests = await Request.find({
      ...dateFilter,
      currentStage: stage,
      [availableField]: true,
      [assignedField]: null,
    })
      .populate('product', 'name')
      .sort({ submittedAt: -1 })
      .select(`requestId customerName customerEmail status submittedAt product`);

    // My requests statistics
    const myRequestsStats = await Request.aggregate([
      {
        $match: {
          ...dateFilter,
          [assignedField]: user._id,
          currentStage: stage,
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Total requests handled
    const totalHandled = myAssignedRequests.length;
    const completedCount = myAssignedRequests.filter(
      r => r.status === (stage === 'technical' ? 'technical_completed' : `${stage}_approved`)
    ).length;

    // Recent notifications
    const unreadCount = await getUnreadCount(user._id);
    
    const recentNotifications = await Notification.find({ user: user._id })
      .populate('request', 'requestId customerName status currentStage')
      .sort({ createdAt: -1 })
      .limit(10)
      .select('type title message isRead createdAt request');

    // My performance (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentAssigned = await Request.countDocuments({
      [assignedField]: user._id,
      currentStage: stage,
      submittedAt: { $gte: thirtyDaysAgo },
    });

    // Requests by product
    const requestsByProduct = await Request.aggregate([
      {
        $match: {
          ...dateFilter,
          [assignedField]: user._id,
          currentStage: stage,
        }
      },
      {
        $group: {
          _id: '$product',
          count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'productDetails'
        }
      },
      {
        $unwind: '$productDetails'
      },
      {
        $project: {
          productName: '$productDetails.name',
          count: 1
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalHandled,
          completedCount,
          availableCount: availableRequests.length,
          unreadNotifications: unreadCount,
          recentAssigned,
        },
        myRequestsByStatus: myRequestsStats.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {}),
        myAssignedRequests: myAssignedRequests.slice(0, 10), // Last 10
        availableRequests,
        requestsByProduct,
        recentNotifications,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

