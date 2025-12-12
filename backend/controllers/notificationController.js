const {
  getUserNotifications,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
  sendNotificationToUsers,
  deleteNotification,
} = require('../services/notificationService');
const User = require('../models/User');

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
exports.getNotifications = async (req, res) => {
  try {
    const { limit = 50, unreadOnly = false } = req.query;
    const userId = req.user._id;

    const notifications = await getUserNotifications(
      userId,
      parseInt(limit),
      unreadOnly === 'true'
    );

    res.status(200).json({
      success: true,
      count: notifications.length,
      data: notifications,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get unread notification count
// @route   GET /api/notifications/unread-count
// @access  Private
exports.getUnreadCount = async (req, res) => {
  try {
    const userId = req.user._id;
    const count = await getUnreadCount(userId);

    res.status(200).json({
      success: true,
      count,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
exports.markNotificationAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const notification = await markAsRead(id, userId);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    res.status(200).json({
      success: true,
      data: notification,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
exports.markAllNotificationsAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const result = await markAllAsRead(userId);

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Create notification (Super Admin, Admin, or Staff)
// @route   POST /api/notifications/create
// @access  Private
exports.createNotification = async (req, res) => {
  try {
    const { userIds, type, title, message, replyTo } = req.body;
    const userRole = req.user.role;
    const userDepartment = req.user.department;

    if (!title || !message || !type) {
      return res.status(400).json({
        success: false,
        message: 'Title, message, and type are required',
      });
    }

    let targetUserIds = [];

    // Super Admin can send to anyone
    if (userRole === 'super_admin') {
      if (userIds && Array.isArray(userIds) && userIds.length > 0) {
        targetUserIds = userIds;
      } else {
        // Get all users except customers
        const allUsers = await User.find({
          role: { $ne: 'customer' },
        }).select('_id');
        targetUserIds = allUsers.map((u) => u._id.toString());
      }
    }
    // Admin can send to super admin or their staff
    else if (userRole.includes('_admin')) {
      if (userIds && Array.isArray(userIds) && userIds.length > 0) {
        // Verify that userIds are either super admin or staff in their department
        const targetUsers = await User.find({
          _id: { $in: userIds },
          $or: [
            { role: 'super_admin' },
            { role: `${userDepartment}_staff` },
            { role: `${userDepartment}_admin` },
          ],
        }).select('_id');
        targetUserIds = targetUsers.map((u) => u._id.toString());
      } else {
        // Default: send to all staff in their department
        const staffUsers = await User.find({
          role: `${userDepartment}_staff`,
        }).select('_id');
        targetUserIds = staffUsers.map((u) => u._id.toString());
      }
    }
    // Staff can send to their admin or super admin
    else if (userRole.includes('_staff')) {
      if (userIds && Array.isArray(userIds) && userIds.length > 0) {
        // Verify that userIds are either super admin or admin in their department
        const targetUsers = await User.find({
          _id: { $in: userIds },
          $or: [
            { role: 'super_admin' },
            { role: `${userDepartment}_admin` },
          ],
        }).select('_id');
        targetUserIds = targetUsers.map((u) => u._id.toString());
      } else {
        // Default: send to admin in their department
        const adminUsers = await User.find({
          role: `${userDepartment}_admin`,
        }).select('_id');
        targetUserIds = adminUsers.map((u) => u._id.toString());
      }
    } else {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to send notifications',
      });
    }

    if (targetUserIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid users found to send notification to',
      });
    }

    // Use message type for replies, otherwise use provided type
    const notificationType = replyTo ? 'message' : type;

    const notifications = await sendNotificationToUsers(
      targetUserIds,
      notificationType,
      title,
      message,
      req.user._id,
      replyTo
    );

    res.status(201).json({
      success: true,
      message: `Notification sent to ${notifications.length} user(s)`,
      count: notifications.length,
      data: notifications,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const result = await deleteNotification(id, userId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Notification deleted successfully',
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};




