const mongoose = require('mongoose');

const LeadSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  name: {
    type: String,
    required: [true, 'Lead name is required'],
    trim: true,
    maxlength: 120
  },
  phone: {
    type: String,
    default: '',
    trim: true,
    maxlength: 40
  },
  email: {
    type: String,
    default: '',
    trim: true,
    maxlength: 120
  },
  source: {
    type: String,
    enum: ['Cold Call', 'Upwork', 'Freelancer', 'LinkedIn #1', 'LinkedIn #2', 'Email', 'Referral', 'Other'],
    default: 'Cold Call'
  },
  stage: {
    type: String,
    enum: ['New', 'Contacted', 'Follow-up', 'Proposal Sent', 'Won', 'Lost'],
    default: 'New'
  },
  dealValue: {
    type: Number,
    default: 0,
    min: 0
  },
  nextFollowUpDate: {
    type: Date,
    default: null
  },
  lastContactedAt: {
    type: Date,
    default: null
  },
  proposalSentAt: {
    type: Date,
    default: null
  },
  notes: {
    type: String,
    default: '',
    trim: true,
    maxlength: 600
  }
}, { timestamps: true });

LeadSchema.index({ user: 1, stage: 1, nextFollowUpDate: 1 });

module.exports = mongoose.model('Lead', LeadSchema);
