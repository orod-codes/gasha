const Request = require('../models/Request');
const { notifyAllStaff, claimRequest, sendWorkflowEmail } = require('../services/workflowService');
const { createAuditLog } = require('../middleware/auditLog');
const { notifyAllStaffNewRequest, notifyRequestStatusChange } = require('../services/notificationService');

// @desc    Get requests for current user's department
// @route   GET /api/workflow/requests
// @access  Private
exports.getRequests = async (req, res) => {
  try {
    const { status, stage, availableOnly } = req.query;
    const user = req.user;

    let query = {};

    // Filter based on user role and department
    if (user.role.includes('marketing')) {
      query.currentStage = 'marketing';
      if (user.role === 'marketing_staff') {
        // Staff can see their assigned requests OR available requests
        if (availableOnly === 'true') {
          query.isAvailableForMarketing = true;
          query.assignedMarketingStaff = null;
        } else {
          query.$or = [
            { assignedMarketingStaff: user._id },
            { isAvailableForMarketing: true, assignedMarketingStaff: null }
          ];
        }
      }
    } else if (user.role.includes('contract')) {
      query.currentStage = 'contract';
      if (user.role === 'contract_staff') {
        if (availableOnly === 'true') {
          query.isAvailableForContract = true;
          query.assignedContractStaff = null;
        } else {
          query.$or = [
            { assignedContractStaff: user._id },
            { isAvailableForContract: true, assignedContractStaff: null }
          ];
        }
      }
    } else if (user.role.includes('technical')) {
      query.currentStage = 'technical';
      if (user.role === 'technical_staff') {
        if (availableOnly === 'true') {
          query.isAvailableForTechnical = true;
          query.assignedTechnicalStaff = null;
        } else {
          query.$or = [
            { assignedTechnicalStaff: user._id },
            { isAvailableForTechnical: true, assignedTechnicalStaff: null }
          ];
        }
      }
    } else if (user.role === 'super_admin') {
      // Super admin can see all requests
    } else {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized access',
      });
    }

    if (status) {
      query.status = status;
    }
    if (stage) {
      query.currentStage = stage;
    }

    const requests = await Request.find(query)
      .populate('product', 'name')
      .populate('assignedMarketingStaff', 'name email')
      .populate('assignedContractStaff', 'name email')
      .populate('assignedTechnicalStaff', 'name email')
      .sort({ submittedAt: -1 });

    res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get single request
// @route   GET /api/workflow/requests/:id
// @access  Private
exports.getRequest = async (req, res) => {
  try {
    const request = await Request.findById(req.params.id)
      .populate('product')
      .populate('assignedMarketingStaff', 'name email')
      .populate('assignedContractStaff', 'name email')
      .populate('assignedTechnicalStaff', 'name email');

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found',
      });
    }

    res.status(200).json({
      success: true,
      data: request,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Claim request (first come first served)
// @route   POST /api/workflow/claim/:id
// @access  Private (Staff)
exports.claimRequest = async (req, res) => {
  try {
    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found',
      });
    }

    const user = req.user;
    let stage = null;

    // Determine stage based on user role
    if (user.role === 'marketing_staff') {
      stage = 'marketing';
    } else if (user.role === 'contract_staff') {
      stage = 'contract';
    } else if (user.role === 'technical_staff') {
      stage = 'technical';
    } else {
      return res.status(403).json({
        success: false,
        message: 'Only staff members can claim requests',
      });
    }

    // Verify request is in correct stage
    if (request.currentStage !== stage) {
      return res.status(400).json({
        success: false,
        message: `Request is not in ${stage} stage`,
      });
    }

    // Try to claim the request
    const result = await claimRequest(request, stage, user._id);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }

    // Create audit log
    await createAuditLog('request_claimed', 'request', request._id, user, {
      stage,
    }, req);

    // Notify user about successful claim
    await notifyRequestStatusChange(
      user._id,
      request._id,
      'request_assigned',
      `Request Claimed - ${request.requestId}`,
      `You successfully claimed request ${request.requestId}`
    );

    res.status(200).json({
      success: true,
      message: 'Request claimed successfully',
      data: result.request,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Marketing approval/rejection
// @route   PUT /api/workflow/marketing/:id
// @access  Private (Marketing Staff/Admin)
exports.marketingDecision = async (req, res) => {
  try {
    const { decision, reason } = req.body; // decision: 'approved' or 'rejected'

    if (!decision || !['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid decision (approved/rejected)',
      });
    }

    if (decision === 'rejected' && !reason) {
      return res.status(400).json({
        success: false,
        message: 'Reason is required for rejection',
      });
    }

    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found',
      });
    }

    if (request.currentStage !== 'marketing') {
      return res.status(400).json({
        success: false,
        message: 'Request is not in marketing stage',
      });
    }

    // Check if request is assigned to this user (for staff)
    if (req.user.role === 'marketing_staff' && request.assignedMarketingStaff?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'This request is not assigned to you',
      });
    }

    // Update request
    request.marketingDecision = {
      decision,
      reason: reason || null,
      decidedBy: req.user._id,
      decidedAt: new Date(),
    };

    if (decision === 'approved') {
      request.status = 'marketing_approved';
      request.currentStage = 'contract';
      
      // Notify all contract staff (first come first served)
      const contractStaffIds = await notifyAllStaff(request, 'contract');
      if (contractStaffIds.length > 0) {
        // Mark request as available for contract
        request.isAvailableForContract = true;
        
        // Send real-time notification to ALL contract staff simultaneously
        await notifyAllStaffNewRequest(contractStaffIds, request._id, 'contract');
      }

      await request.save();
      await sendWorkflowEmail(request, 'marketing_approved', 'approved');
      
      // Notify marketing staff about approval
      await notifyRequestStatusChange(
        request.assignedMarketingStaff,
        request._id,
        'request_approved',
        `Request Approved - ${request.requestId}`,
        `You approved request ${request.requestId} and it has been forwarded to Contract department.`
      );
    } else {
      request.status = 'marketing_rejected';
      await request.save();
      await sendWorkflowEmail(request, 'marketing_rejected', 'rejected', reason);
      
      // Notify marketing staff about rejection
      await notifyRequestStatusChange(
        request.assignedMarketingStaff,
        request._id,
        'request_rejected',
        `Request Rejected - ${request.requestId}`,
        `You rejected request ${request.requestId}. Reason: ${reason || 'No reason provided'}.`
      );
    }

    await createAuditLog('marketing_decision', 'request', request._id, req.user, {
      decision,
      reason,
    }, req);

    res.status(200).json({
      success: true,
      data: request,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Contract approval/rejection
// @route   PUT /api/workflow/contract/:id
// @access  Private (Contract Staff/Admin)
exports.contractDecision = async (req, res) => {
  try {
    const { decision, reason } = req.body;

    if (!decision || !['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid decision (approved/rejected)',
      });
    }

    if (decision === 'rejected' && !reason) {
      return res.status(400).json({
        success: false,
        message: 'Reason is required for rejection',
      });
    }

    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found',
      });
    }

    if (request.currentStage !== 'contract') {
      return res.status(400).json({
        success: false,
        message: 'Request is not in contract stage',
      });
    }

    // Check if request is assigned to this user (for staff)
    if (req.user.role === 'contract_staff' && request.assignedContractStaff?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'This request is not assigned to you',
      });
    }

    request.contractDecision = {
      decision,
      reason: reason || null,
      decidedBy: req.user._id,
      decidedAt: new Date(),
    };

    if (decision === 'approved') {
      request.status = 'contract_approved';
      request.currentStage = 'technical';
      
      // Notify all technical staff (first come first served)
      const technicalStaffIds = await notifyAllStaff(request, 'technical');
      if (technicalStaffIds.length > 0) {
        // Mark request as available for technical
        request.isAvailableForTechnical = true;
        
        // Send real-time notification to ALL technical staff simultaneously
        await notifyAllStaffNewRequest(technicalStaffIds, request._id, 'technical');
      }

      await request.save();
      await sendWorkflowEmail(request, 'contract_approved', 'approved');
      
      // Notify contract staff about approval
      await notifyRequestStatusChange(
        request.assignedContractStaff,
        request._id,
        'request_approved',
        `Request Approved - ${request.requestId}`,
        `You approved request ${request.requestId} and it has been forwarded to Technical department.`
      );
    } else {
      request.status = 'contract_rejected';
      await request.save();
      await sendWorkflowEmail(request, 'contract_rejected', 'rejected', reason);
      
      // Notify contract staff about rejection
      await notifyRequestStatusChange(
        request.assignedContractStaff,
        request._id,
        'request_rejected',
        `Request Rejected - ${request.requestId}`,
        `You rejected request ${request.requestId}. Reason: ${reason || 'No reason provided'}.`
      );
    }

    await createAuditLog('contract_decision', 'request', request._id, req.user, {
      decision,
      reason,
    }, req);

    res.status(200).json({
      success: true,
      data: request,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Technical completion/rejection
// @route   PUT /api/workflow/technical/:id
// @access  Private (Technical Staff/Admin)
exports.technicalDecision = async (req, res) => {
  try {
    const { decision, reason, deliverables } = req.body; // decision: 'completed' or 'rejected'

    if (!decision || !['completed', 'rejected'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid decision (completed/rejected)',
      });
    }

    if (decision === 'rejected' && !reason) {
      return res.status(400).json({
        success: false,
        message: 'Reason is required for rejection',
      });
    }

    const request = await Request.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found',
      });
    }

    if (request.currentStage !== 'technical') {
      return res.status(400).json({
        success: false,
        message: 'Request is not in technical stage',
      });
    }

    // Check if request is assigned to this user (for staff)
    if (req.user.role === 'technical_staff' && request.assignedTechnicalStaff?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'This request is not assigned to you',
      });
    }

    request.technicalDecision = {
      decision,
      reason: reason || null,
      deliverables: deliverables || null,
      completedBy: req.user._id,
      completedAt: new Date(),
    };

    if (decision === 'completed') {
      request.status = 'technical_completed';
      request.currentStage = 'completed';
      request.completedAt = new Date();
      await request.save();
      await sendWorkflowEmail(request, 'technical_completed', 'completed');
      
      // Notify technical staff about completion
      await notifyRequestStatusChange(
        request.assignedTechnicalStaff,
        request._id,
        'request_completed',
        `Request Completed - ${request.requestId}`,
        `You completed request ${request.requestId}. ${deliverables ? `Deliverables: ${deliverables}` : ''}`
      );
    } else {
      request.status = 'technical_rejected';
      await request.save();
      await sendWorkflowEmail(request, 'technical_rejected', 'rejected', reason);
      
      // Notify technical staff about rejection
      await notifyRequestStatusChange(
        request.assignedTechnicalStaff,
        request._id,
        'request_rejected',
        `Request Rejected - ${request.requestId}`,
        `You rejected request ${request.requestId}. Reason: ${reason || 'No reason provided'}.`
      );
    }

    await createAuditLog('technical_decision', 'request', request._id, req.user, {
      decision,
      reason,
      deliverables,
    }, req);

    res.status(200).json({
      success: true,
      data: request,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
