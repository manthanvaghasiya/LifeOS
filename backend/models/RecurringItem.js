const mongoose = require('mongoose');

const RecurringItemSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: 120
  },
  kind: {
    type: String,
    enum: ['sip', 'bill', 'subscription', 'income'],
    default: 'bill'
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [1, 'Amount must be greater than 0']
  },
  category: {
    type: String,
    default: 'Bills',
    trim: true,
    maxlength: 60
  },
  investmentType: {
    type: String,
    default: null,
    trim: true,
    maxlength: 60
  },
  fundCategory: {
    type: String,
    enum: ['Index', 'Large-Cap', 'Mid-Cap', 'Flexi-Cap', 'Small-Cap', 'Liquid Fund', 'Gold/Silver ETF', 'Debt', 'Other'],
    default: 'Other'
  },
  broker: {
    type: String,
    enum: ['Groww', 'ICICI Direct', 'Other'],
    default: 'Groww'
  },
  linkedAssetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Asset',
    default: null
  },
  scope: {
    type: String,
    enum: ['personal', 'business'],
    default: 'personal'
  },
  paymentMode: {
    type: String,
    enum: ['Bank', 'Cash'],
    default: 'Bank'
  },
  bankAccountName: {
    type: String,
    default: null,
    trim: true,
    maxlength: 60
  },
  dayOfMonth: {
    type: Number,
    default: 1,
    min: 1,
    max: 31
  },
  isActive: {
    type: Boolean,
    default: true
  },
  // Tracks which month ("YYYY-MM") was most recently confirmed & logged to Finance
  lastLoggedMonth: {
    type: String,
    default: '',
    match: /^(\d{4}-(0[1-9]|1[0-2]))?$/
  },
  notes: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300
  }
}, { timestamps: true, optimisticConcurrency: true });

RecurringItemSchema.index({ user: 1, kind: 1, isActive: 1, dayOfMonth: 1 });
RecurringItemSchema.index({ user: 1, linkedAssetId: 1 }, { partialFilterExpression: { linkedAssetId: { $type: 'objectId' } } });

module.exports = mongoose.model('RecurringItem', RecurringItemSchema);
