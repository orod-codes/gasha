const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateAccount,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', protect, register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.put('/update-account', protect, updateAccount);

module.exports = router;


