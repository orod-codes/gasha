const mongoose = require('mongoose');

const formFieldSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  label: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ['text', 'number', 'dropdown', 'checkbox', 'multiselect', 'textarea'],
    required: true,
  },
  options: {
    type: [String], // For dropdown and multiselect
    default: [],
  },
  required: {
    type: Boolean,
    default: false,
  },
  placeholder: String,
  conditionalField: {
    field: String, // Name of the field this depends on
    value: mongoose.Schema.Types.Mixed, // Value that triggers this field
  },
  order: {
    type: Number,
    default: 0,
  },
});

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  description: {
    type: String,
  },
  formFields: [formFieldSchema],
  marketingStaff: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  contractStaff: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  technicalStaff: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  // Round-robin counters for sequential assignment
  marketingStaffCounter: {
    type: Number,
    default: 0,
  },
  contractStaffCounter: {
    type: Number,
    default: 0,
  },
  technicalStaffCounter: {
    type: Number,
    default: 0,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

productSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Product', productSchema);

