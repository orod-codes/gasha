const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
  requestId: {
    type: String,
    required: false, // Auto-generated in pre-save hook
    unique: true,
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  customerName: {
    type: String,
    required: true,
  },
  customerEmail: {
    type: String,
    required: true,
  },
  formData: {
    type: Map,
    of: mongoose.Schema.Types.Mixed,
    required: true,
  },
  status: {
    type: String,
    enum: ['submitted', 'marketing_approved', 'marketing_rejected', 'contract_approved', 'contract_rejected', 'technical_completed', 'technical_rejected'],
    default: 'submitted',
  },
  currentStage: {
    type: String,
    enum: ['marketing', 'contract', 'technical', 'completed'],
    default: 'marketing',
  },
  assignedMarketingStaff: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  assignedContractStaff: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  assignedTechnicalStaff: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  // Track if request is available for claiming (first come first served)
  isAvailableForMarketing: {
    type: Boolean,
    default: true,
  },
  isAvailableForContract: {
    type: Boolean,
    default: false,
  },
  isAvailableForTechnical: {
    type: Boolean,
    default: false,
  },
  claimedAt: {
    marketing: Date,
    contract: Date,
    technical: Date,
  },
  marketingDecision: {
    decision: {
      type: String,
      enum: ['approved', 'rejected', null],
    },
    reason: String,
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    decidedAt: Date,
  },
  contractDecision: {
    decision: {
      type: String,
      enum: ['approved', 'rejected', null],
    },
    reason: String,
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    decidedAt: Date,
  },
  technicalDecision: {
    decision: {
      type: String,
      enum: ['completed', 'rejected', null],
    },
    reason: String,
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    completedAt: Date,
    deliverables: String,
  },
  submittedAt: {
    type: Date,
    default: Date.now,
  },
  completedAt: Date,
});

// Index for faster lookups
requestSchema.index({ requestId: 1 });
requestSchema.index({ status: 1 });
requestSchema.index({ currentStage: 1 });
requestSchema.index({ customerEmail: 1 });

// Generate unique request ID before saving
requestSchema.pre('save', async function(next) {
  // Always generate requestId if not set (for new documents)
  if (!this.requestId || this.isNew) {
    try {
      const count = await mongoose.model('Request').countDocuments();
      this.requestId = `REQ-${Date.now()}-${count + 1}`;
    } catch (error) {
      // Fallback if countDocuments fails
      this.requestId = `REQ-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
  }
  next();
});

module.exports = mongoose.model('Request', requestSchema);

