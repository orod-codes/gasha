const express = require('express');
const router = express.Router();
const {
  getNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  createNotification,
  deleteNotification,
} = require('../controllers/notificationController');
const { protect, isSuperAdmin } = require('../middleware/auth');

// All notification routes require authentication
router.use(protect);

router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.put('/:id/read', markNotificationAsRead);
router.put('/read-all', markAllNotificationsAsRead);
router.post('/create', protect, createNotification); // Allow all authenticated users (admins and staff)
router.delete('/:id', deleteNotification);

module.exports = router;




