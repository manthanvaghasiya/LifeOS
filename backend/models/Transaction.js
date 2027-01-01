const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    required: [true, 'Please add a text'],
    trim: true,
    maxlength: 200
  },
  amount: {
    type: Number,
    required: [true, 'Please add a positive number'],
    min: [0.01, 'Amount must be greater than 0']
  },
  type: {
    type: String,
    enum: ['income', 'expense', 'transfer'],
    required: true
  },
  scope: {
    type: String,
    enum: ['personal', 'business'],
    default: 'personal'
  },
  category: {
    type: String,
    required: true,
    trim: true,
    maxlength: 60
  },
  investmentType: {
    type: String, // e.g., 'SIP', 'IPO', 'Gold', 'Stocks', 'FD', 'Liquid Fund'
    default: null,
    trim: true,
    maxlength: 60
  },
  paymentMode: {
    type: String,
    enum: ['Cash', 'Bank', 'Investment', 'Khata'],
    default: 'Bank'
  },
  bankAccountName: {
    type: String, // e.g., 'HDFC', 'SBI', 'Kotak'
    default: null,
    trim: true,
    maxlength: 60
  },
  transferTo: {
    type: String,
    enum: ['Cash', 'Bank', 'Investment', 'Khata', null],
    default: null
  },
  transferToAccountName: {
    type: String,
    default: null,
    trim: true,
    maxlength: 60
  },
  date: {
    type: Date,
    default: Date.now
  },
  // When true, entry is tracked in My Flat / Project cost book
  // without deducting from current live Bank/Cash balances (for historical payments).
  excludeFromBalance: {
    type: Boolean,
    default: false
  },
  // Big-Project / Capex isolation: still affects real Bank/Cash balances
  // (unless excludeFromBalance is true), excluded from monthly burn charts & budgets by default.
  isCapex: {
    type: Boolean,
    default: false,
    index: true
  },
  projectId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    default: null,
    index: true
  },
  phaseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProjectPhase',
    default: null
  },
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProjectVendor',
    default: null
  },
  paymentKind: {
    type: String,
    enum: ['advance', 'milestone', 'material', 'labour', 'final', 'other', null],
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

TransactionSchema.index({ user: 1, date: -1 });
TransactionSchema.index({ user: 1, scope: 1, date: -1 });
TransactionSchema.index({ user: 1, type: 1, date: -1 });
TransactionSchema.index({ user: 1, title: 1, createdAt: -1 });

module.exports = mongoose.model('Transaction', TransactionSchema);