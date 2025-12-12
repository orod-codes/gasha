const Notification = require('../models/Notification');
const Request = require('../models/Request');
const Product = require('../models/Product');

// Store active socket connections by user ID
const activeConnections = new Map();

// Register socket connection for a user
const registerConnection = (userId, socket) => {
  activeConnections.set(userId.toString(), socket);
  console.log(`User ${userId} connected. Total connections: ${activeConnections.size}`);
};

// Remove socket connection
const removeConnection = (userId) => {
  activeConnections.delete(userId.toString());
  console.log(`User ${userId} disconnected. Total connections: ${activeConnections.size}`);
};

// Get socket for a user
const getSocket = (userId) => {
  return activeConnections.get(userId.toString());
};

// Create notification and send real-time update
const createAndSendNotification = async (userId, requestId, type, title, message) => {
  try {
    // Create notification in database
    const notification = await Notification.create({
      user: userId,
      request: requestId,
      type,
      title,
      message,
    });

    // Populate notification with request details
    const populatedNotification = await Notification.findById(notification._id)
      .populate('request', 'requestId customerName status currentStage');

    // Send real-time notification via WebSocket
    const socket = getSocket(userId.toString());
    if (socket) {
      socket.emit('new_notification', {
        success: true,
        data: populatedNotification,
      });
      console.log(`✅ Real-time notification sent to user ${userId} (socket connected)`);
    } else {
      console.log(`⚠️ User ${userId} is not connected via WebSocket - notification saved but not delivered in real-time`);
    }

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    return null;
  }
};

// Notify staff about new request assignment
const notifyStaffAssignment = async (staffId, requestId, stage) => {
  const request = await Request.findById(requestId).populate('product', 'name');
  
  if (!request) return;

  const title = `New Request Assigned - ${request.requestId}`;
  const message = `You have been assigned a new ${stage} request for product: ${request.product.name}`;

  await createAndSendNotification(
    staffId,
    requestId,
    'request_assigned',
    title,
    message
  );
};

// Notify all staff about new available request (first come first served)
const notifyAllStaffNewRequest = async (staffIds, requestId, stage) => {
  const request = await Request.findById(requestId).populate('product', 'name');
  
  if (!request) {
    console.log(`Request ${requestId} not found for notification`);
    return;
  }

  if (!staffIds || staffIds.length === 0) {
    console.log(`No staff IDs provided for request ${requestId}`);
    return;
  }

  const title = `New Request Available - ${request.requestId}`;
  const message = `A new ${stage} request is available for product: ${request.product.name}. Be the first to claim it!`;

  // Notify all staff simultaneously
  const notificationPromises = staffIds.map(staffId => 
    createAndSendNotification(
      staffId,
      requestId,
      'new_request',
      title,
      message
    )
  );

  const results = await Promise.all(notificationPromises);
  const successCount = results.filter(r => r !== null).length;
  console.log(`Notified ${successCount}/${staffIds.length} staff members about new request ${request.requestId} (stage: ${stage})`);
};

// Notify about request status change
const notifyRequestStatusChange = async (userId, requestId, type, title, message) => {
  await createAndSendNotification(userId, requestId, type, title, message);
};

// Get notifications for a user
const getUserNotifications = async (userId, limit = 50, unreadOnly = false) => {
  const query = { user: userId };
  if (unreadOnly) {
    query.isRead = false;
  }

  const notifications = await Notification.find(query)
    .populate({
      path: 'request',
      select: 'requestId customerName status currentStage',
      strictPopulate: false, // Allow null requests
    })
    .populate({
      path: 'fromUser',
      select: 'name email role',
      strictPopulate: false,
    })
    .populate({
      path: 'replyTo',
      select: 'title message fromUser createdAt',
      populate: {
        path: 'fromUser',
        select: 'name email role',
      },
      strictPopulate: false,
    })
    .sort({ createdAt: -1 })
    .limit(limit);

  return notifications;
};

// Mark notification as read
const markAsRead = async (notificationId, userId) => {
  const notification = await Notification.findOne({
    _id: notificationId,
    user: userId,
  });

  if (!notification) {
    return null;
  }

  notification.isRead = true;
  notification.readAt = new Date();
  await notification.save();

  return notification;
};

// Mark all notifications as read for a user
const markAllAsRead = async (userId) => {
  const result = await Notification.updateMany(
    { user: userId, isRead: false },
    { isRead: true, readAt: new Date() }
  );

  return result;
};

// Get unread count for a user
const getUnreadCount = async (userId) => {
  return await Notification.countDocuments({
    user: userId,
    isRead: false,
  });
};

// Create notification for admin announcements (no request required)
const createAdminNotification = async (userId, type, title, message, fromUser = null, replyTo = null) => {
  try {
    const notification = await Notification.create({
      user: userId,
      request: null,
      type,
      title,
      message,
      fromUser: fromUser,
      replyTo: replyTo,
    });

    // Populate notification (without request since it's null)
    const populatedNotification = await Notification.findById(notification._id)
      .populate({
        path: 'request',
        select: 'requestId customerName status currentStage',
        strictPopulate: false,
      })
      .populate({
        path: 'fromUser',
        select: 'name email role',
        strictPopulate: false,
      })
      .populate({
        path: 'replyTo',
        select: 'title message fromUser',
        populate: {
          path: 'fromUser',
          select: 'name email role',
        },
        strictPopulate: false,
      });

    // Send real-time notification via WebSocket
    const socket = getSocket(userId.toString());
    if (socket) {
      socket.emit('new_notification', {
        success: true,
        data: populatedNotification || notification,
      });
      console.log(`✅ Real-time notification sent to user ${userId} (socket connected)`);
    } else {
      console.log(`⚠️ User ${userId} is not connected via WebSocket - notification saved but not delivered in real-time`);
    }

    return populatedNotification || notification;
  } catch (error) {
    console.error('Error creating admin notification:', error);
    return null;
  }
};

// Send notification to all users or specific users
const sendNotificationToUsers = async (userIds, type, title, message, fromUser = null, replyTo = null) => {
  try {
    const notifications = [];
    for (const userId of userIds) {
      const notification = await createAdminNotification(userId, type, title, message, fromUser, replyTo);
      if (notification) {
        notifications.push(notification);
      }
    }
    return notifications;
  } catch (error) {
    console.error('Error sending notifications to users:', error);
    return [];
  }
};

// Delete notification
const deleteNotification = async (notificationId, userId) => {
  const notification = await Notification.findOne({
    _id: notificationId,
    user: userId,
  });

  if (!notification) {
    return null;
  }

  await Notification.deleteOne({ _id: notificationId });
  return { deleted: true, id: notificationId };
};

module.exports = {
  registerConnection,
  removeConnection,
  getSocket,
  createAndSendNotification,
  notifyStaffAssignment,
  notifyRequestStatusChange,
  getUserNotifications,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
  createAdminNotification,
  sendNotificationToUsers,
  deleteNotification,
};

