const express = require('express');
const router = express.Router();
const {
  submitRequest,
  getRequestStatus,
} = require('../controllers/customerController');

router.post('/submit', submitRequest);
router.get('/request/:requestId', getRequestStatus);

module.exports = router;


