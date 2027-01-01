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
  // Exact integer minor units (paise: 1 INR = 100 paise) — populated automatically via pre('validate')
  amountPaise: {
    type: Number,
    default: null,
    min: [1, 'amountPaise must be >= 1'],
    validate: {
      validator: (v) => v === null || v === undefined || Number.isSafeInteger(v),
      message: 'amountPaise must be an integer'
    }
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
  // Deduplication keys for network retries, offline queue & CSV/PDF reconciliation
  clientRequestId: {
    type: String,
    default: null,
    trim: true,
    maxlength: 128
  },
  sourceRef: {
    type: String,
    default: null,
    trim: true,
    maxlength: 160
  },
  // Soft-delete marker for financial auditability (null = active record)
  deletedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true, optimisticConcurrency: true });

TransactionSchema.pre('validate', function () {
  // Enforce transferTo on new inserts; allow legacy pre-migration transfers to be edited cleanly until backfilled
  if (this.isNew && this.type === 'transfer' && !this.transferTo) {
    this.invalidate('transferTo', 'transferTo is required when type is transfer');
  }
  if (this.type !== 'transfer' && this.transferTo) {
    this.invalidate('transferTo', 'transferTo must be null for non-transfer transactions');
  }
  if (this.amountPaise == null && Number.isFinite(Number(this.amount)) && Number(this.amount) > 0) {
    const computed = Math.round((Number(this.amount) + Number.EPSILON) * 100);
    if (Number.isSafeInteger(computed) && computed >= 1) {
      this.amountPaise = computed;
    }
  }
});

TransactionSchema.index({ user: 1, date: -1 });
TransactionSchema.index({ user: 1, scope: 1, date: -1 });
TransactionSchema.index({ user: 1, type: 1, date: -1 });
TransactionSchema.index({ user: 1, type: 1, isCapex: 1, date: -1 });
TransactionSchema.index({ user: 1, title: 1, createdAt: -1 });
TransactionSchema.index({ user: 1, phaseId: 1 }, { partialFilterExpression: { phaseId: { $type: 'objectId' } } });
TransactionSchema.index({ user: 1, vendorId: 1 }, { partialFilterExpression: { vendorId: { $type: 'objectId' } } });
TransactionSchema.index(
  { user: 1, clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } }
);
TransactionSchema.index(
  { user: 1, sourceRef: 1 },
  { unique: true, partialFilterExpression: { sourceRef: { $type: 'string' } } }
);

module.exports = mongoose.model('Transaction', TransactionSchema);