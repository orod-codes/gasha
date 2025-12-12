const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: function() {
      return this.role !== 'customer';
    },
  },
  role: {
    type: String,
    enum: ['super_admin', 'marketing_admin', 'marketing_staff', 'contract_admin', 'contract_staff', 'technical_admin', 'technical_staff'],
    required: true,
  },
  department: {
    type: String,
    enum: ['marketing', 'contract', 'technical'],
    required: function() {
      return ['marketing_admin', 'marketing_staff', 'contract_admin', 'contract_staff', 'technical_admin', 'technical_staff'].includes(this.role);
    },
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});
// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  if (this.password) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
  next();
});
// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};
module.exports = mongoose.model('User', userSchema);


