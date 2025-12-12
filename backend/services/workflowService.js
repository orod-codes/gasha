const Request = require('../models/Request');
const Product = require('../models/Product');
const { sendEmail } = require('../config/email');

// Notify all staff about new request (first come first served)
const notifyAllStaff = async (request, stage) => {
  const product = await Product.findById(request.product).populate(`${stage}Staff`);
  
  if (!product) {
    console.log(`Product not found for request ${request._id}`);
    return [];
  }
  
  const staffArray = product[`${stage}Staff`];
  if (!staffArray || staffArray.length === 0) {
    console.log(`No ${stage} staff assigned to product ${product.name}`);
    return [];
  }
  
  // Get all staff members (hard deletes mean if they exist, they're active)
  const User = require('../models/User');
  const activeStaffIds = [];
  
  for (const staff of staffArray) {
    const staffId = staff._id || staff;
    const staffUser = await User.findById(staffId);
    if (staffUser) {
      activeStaffIds.push(staffId);
    }
  }
  
  console.log(`Found ${activeStaffIds.length} active ${stage} staff for product ${product.name}`);
  
  // Return all active staff IDs - they will all be notified simultaneously
  return activeStaffIds;
};

// Claim request for a staff member (first come first served)
const claimRequest = async (request, stage, staffId) => {
  const availabilityField = `isAvailableFor${stage.charAt(0).toUpperCase() + stage.slice(1)}`;
  const assignedField = `assigned${stage.charAt(0).toUpperCase() + stage.slice(1)}Staff`;
  const claimedField = `claimedAt.${stage}`;
  
  // Check if request is available for claiming
  if (!request[availabilityField]) {
    return { success: false, message: 'Request is not available for claiming' };
  }
  
  // Try to claim (check if already claimed by someone else)
  // Use atomic operation to prevent race conditions
  const updatedRequest = await Request.findOneAndUpdate(
    {
      _id: request._id,
      [availabilityField]: true,
      [assignedField]: null, // Not already assigned
    },
    {
      [assignedField]: staffId,
      [availabilityField]: false,
      [claimedField]: new Date(),
    },
    { new: true }
  );
  
  if (!updatedRequest) {
    return { success: false, message: 'Request was already claimed by another staff member' };
  }
  
  return { success: true, request: updatedRequest };
};

// Send email notifications based on workflow stage
const sendWorkflowEmail = async (request, stage, action, reason = null) => {
  // Populate request with necessary references
  const populatedRequest = await Request.findById(request._id)
    .populate('product', 'name')
    .populate('assignedMarketingStaff', 'email name')
    .populate('assignedContractStaff', 'email name')
    .populate('assignedTechnicalStaff', 'email name');
  
  if (!populatedRequest) {
    console.error('Request not found for email notification');
    return;
  }
  
  const product = populatedRequest.product || await Product.findById(request.product);
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
  
  let subject, html, recipients = [];

  switch (stage) {
    case 'submission':
      subject = `Request Submitted - ${populatedRequest.requestId}`;
      html = `
        <h2>Request Submitted Successfully</h2>
        <p>Dear ${populatedRequest.customerName},</p>
        <p>Your request has been submitted successfully.</p>
        <p><strong>Request ID:</strong> ${populatedRequest.requestId}</p>
        <p><strong>Product:</strong> ${product ? product.name : 'N/A'}</p>
        <p>You will receive updates via email as your request progresses through the workflow.</p>
        <p>View your request: <a href="${frontendUrl}/request/${populatedRequest.requestId}">${frontendUrl}/request/${populatedRequest.requestId}</a></p>
      `;
      recipients = [populatedRequest.customerEmail];
      break;

    case 'marketing_approved':
      subject = `Marketing Approval - ${populatedRequest.requestId}`;
      html = `
        <h2>Request Approved by Marketing</h2>
        <p>Dear ${populatedRequest.customerName},</p>
        <p>Your request <strong>${populatedRequest.requestId}</strong> has been approved by the Marketing department.</p>
        <p>The request is now being reviewed by the Contract department.</p>
        <p>View your request: <a href="${frontendUrl}/request/${populatedRequest.requestId}">${frontendUrl}/request/${populatedRequest.requestId}</a></p>
      `;
      recipients = [populatedRequest.customerEmail];
      break;

    case 'marketing_rejected':
      subject = `Marketing Rejection - ${populatedRequest.requestId}`;
      html = `
        <h2>Request Rejected by Marketing</h2>
        <p>Dear ${populatedRequest.customerName},</p>
        <p>Unfortunately, your request <strong>${populatedRequest.requestId}</strong> has been rejected by the Marketing department.</p>
        <p><strong>Reason:</strong> ${reason || 'No reason provided'}</p>
        <p>If you have any questions, please contact our support team.</p>
      `;
      recipients = [populatedRequest.customerEmail];
      break;

    case 'contract_approved':
      subject = `Contract Approval - ${populatedRequest.requestId}`;
      html = `
        <h2>Request Approved by Contract Department</h2>
        <p>Dear ${populatedRequest.customerName},</p>
        <p>Your request <strong>${populatedRequest.requestId}</strong> has been approved by the Contract department.</p>
        <p>The request is now being processed by the Technical team.</p>
        <p>View your request: <a href="${frontendUrl}/request/${populatedRequest.requestId}">${frontendUrl}/request/${populatedRequest.requestId}</a></p>
      `;
      recipients = [populatedRequest.customerEmail];
      break;

    case 'contract_rejected':
      // Notify customer
      subject = `Contract Rejection - ${populatedRequest.requestId}`;
      html = `
        <h2>Request Rejected by Contract Department</h2>
        <p>Dear ${populatedRequest.customerName},</p>
        <p>Unfortunately, your request <strong>${populatedRequest.requestId}</strong> has been rejected by the Contract department.</p>
        <p><strong>Reason:</strong> ${reason || 'No reason provided'}</p>
        <p>The Marketing department has been notified and will review this decision.</p>
      `;
      recipients = [populatedRequest.customerEmail];
      
      // Also notify marketing staff
      if (populatedRequest.assignedMarketingStaff && populatedRequest.assignedMarketingStaff.email) {
        const marketingSubject = `Contract Rejection Notification - ${populatedRequest.requestId}`;
        const marketingHtml = `
          <h2>Contract Department Rejected Request</h2>
          <p>The request <strong>${populatedRequest.requestId}</strong> that you previously approved has been rejected by the Contract department.</p>
          <p><strong>Reason:</strong> ${reason || 'No reason provided'}</p>
          <p><strong>Customer:</strong> ${populatedRequest.customerName} (${populatedRequest.customerEmail})</p>
        `;
        await sendEmail(populatedRequest.assignedMarketingStaff.email, marketingSubject, marketingHtml);
      }
      break;

    case 'technical_completed':
      // Notify customer
      subject = `Request Completed - ${populatedRequest.requestId}`;
      html = `
        <h2>Request Completed Successfully</h2>
        <p>Dear ${populatedRequest.customerName},</p>
        <p>Your request <strong>${populatedRequest.requestId}</strong> has been completed by the Technical team.</p>
        ${populatedRequest.technicalDecision && populatedRequest.technicalDecision.deliverables ? `<p><strong>Deliverables:</strong> ${populatedRequest.technicalDecision.deliverables}</p>` : ''}
        <p>View your request: <a href="${frontendUrl}/request/${populatedRequest.requestId}">${frontendUrl}/request/${populatedRequest.requestId}</a></p>
        <p>Thank you for using our service!</p>
      `;
      recipients = [populatedRequest.customerEmail];
      
      // Also notify marketing and contract staff
      const completionSummary = `
        <h2>Request Completed - ${populatedRequest.requestId}</h2>
        <p>The request has been successfully completed by the Technical team.</p>
        <p><strong>Customer:</strong> ${populatedRequest.customerName} (${populatedRequest.customerEmail})</p>
        <p><strong>Product:</strong> ${product ? product.name : 'N/A'}</p>
        ${populatedRequest.technicalDecision && populatedRequest.technicalDecision.deliverables ? `<p><strong>Deliverables:</strong> ${populatedRequest.technicalDecision.deliverables}</p>` : ''}
      `;
      
      if (populatedRequest.assignedMarketingStaff && populatedRequest.assignedMarketingStaff.email) {
        await sendEmail(populatedRequest.assignedMarketingStaff.email, `Request Completed - ${populatedRequest.requestId}`, completionSummary);
      }
      if (populatedRequest.assignedContractStaff && populatedRequest.assignedContractStaff.email) {
        await sendEmail(populatedRequest.assignedContractStaff.email, `Request Completed - ${populatedRequest.requestId}`, completionSummary);
      }
      break;

    case 'technical_rejected':
      subject = `Technical Rejection - ${populatedRequest.requestId}`;
      html = `
        <h2>Request Rejected by Technical Team</h2>
        <p>Dear ${populatedRequest.customerName},</p>
        <p>Unfortunately, your request <strong>${populatedRequest.requestId}</strong> has been rejected by the Technical team.</p>
        <p><strong>Reason:</strong> ${reason || 'No reason provided'}</p>
      `;
      recipients = [populatedRequest.customerEmail];
      break;
  }

  // Send emails to all recipients
  for (const recipient of recipients) {
    await sendEmail(recipient, subject, html);
  }
};

module.exports = {
  notifyAllStaff,
  claimRequest,
  sendWorkflowEmail,
};

