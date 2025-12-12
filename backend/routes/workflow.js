const express = require('express');
const router = express.Router();
const {
  getRequests,
  getRequest,
  claimRequest,
  marketingDecision,
  contractDecision,
  technicalDecision,
} = require('../controllers/workflowController');
const { protect } = require('../middleware/auth');

// All workflow routes require authentication
router.use(protect);

router.get('/requests', getRequests);
router.get('/requests/:id', getRequest);
router.post('/claim/:id', claimRequest);
router.put('/marketing/:id', marketingDecision);
router.put('/contract/:id', contractDecision);
router.put('/technical/:id', technicalDecision);

module.exports = router;

