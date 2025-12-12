const Request = require('../models/Request');
const Product = require('../models/Product');
const { notifyAllStaff, sendWorkflowEmail } = require('../services/workflowService');
const { createAuditLog } = require('../middleware/auditLog');
const { notifyAllStaffNewRequest } = require('../services/notificationService');

// @desc    Submit customer request
// @route   POST /api/customer/submit
// @access  Public
exports.submitRequest = async (req, res) => {
  try {
    const { productId, customerName, customerEmail, formData } = req.body;

    // Validation
    if (!productId || !customerName || !customerEmail || !formData) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields',
      });
    }

    // Check if product exists and is active
    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Product not found or inactive',
      });
    }

    // Validate form fields based on product configuration
    const requiredFields = product.formFields.filter(field => field.required);
    for (const field of requiredFields) {
      if (!formData[field.name]) {
        return res.status(400).json({
          success: false,
          message: `Field '${field.label}' is required`,
        });
      }
    }

    // Create request - mark as available for claiming (first come first served)
    const request = await Request.create({
      product: productId,
      customerName,
      customerEmail,
      formData,
      status: 'submitted',
      currentStage: 'marketing',
      isAvailableForMarketing: true, // Available for staff to claim
    });

    // Notify all marketing staff assigned to this product about the new request
    const marketingStaffIds = await notifyAllStaff(request, 'marketing');
    console.log(`📢 Found ${marketingStaffIds?.length || 0} marketing staff for product ${product.name}`);
    
    if (marketingStaffIds && marketingStaffIds.length > 0) {
      // Send notifications to all staff (first come first served)
      await notifyAllStaffNewRequest(marketingStaffIds, request._id, 'marketing');
      console.log(`✅ Notifications sent to ${marketingStaffIds.length} staff members for request ${request.requestId}`);
    } else {
      console.log(`⚠️ No marketing staff assigned to product ${product.name} - no notifications sent`);
    }

    // Send submission confirmation email
    await sendWorkflowEmail(request, 'submission', 'submitted');

    // Create audit log
    await createAuditLog('request_submitted', 'request', request._id, null, {
      customerEmail,
      productId,
    }, req);

    res.status(201).json({
      success: true,
      data: {
        requestId: request.requestId,
        message: 'Request submitted successfully',
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get request status (public)
// @route   GET /api/customer/request/:requestId
// @access  Public
exports.getRequestStatus = async (req, res) => {
  try {
    const { requestId } = req.params;

    const request = await Request.findOne({ requestId })
      .populate('product', 'name description')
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

