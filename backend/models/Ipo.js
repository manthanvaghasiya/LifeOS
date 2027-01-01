const mongoose = require('mongoose');

const IpoSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  companyName: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true,
    maxlength: 120
  },
  issueType: {
    type: String,
    enum: ['Mainboard', 'SME'],
    default: 'Mainboard'
  },
  status: {
    type: String,
    enum: ['Watchlist', 'Applied', 'Allotted', 'Not Allotted', 'Listed'],
    default: 'Watchlist'
  },
  openDate: { type: Date, default: null },
  closeDate: { type: Date, default: null },
  allotmentDate: { type: Date, default: null },
  listingDate: { type: Date, default: null },
  lotSize: { type: Number, default: 0, min: 0 },
  lotsApplied: { type: Number, default: 1, min: 0 },
  bidPrice: { type: Number, default: 0, min: 0 },
  amountBlocked: { type: Number, default: 0, min: 0 },
  upiBank: { type: String, default: '', trim: true, maxlength: 60 },
  mandateStatus: {
    type: String,
    enum: ['Pending', 'Approved / Locked', 'Revoked / Unblocked', 'Debited'],
    default: 'Pending'
  },
  broker: {
    type: String,
    enum: ['Groww', 'ICICI Direct', 'ASBA / Bank', 'Other'],
    default: 'Groww'
  },
  applicantName: { type: String, default: 'Self', trim: true, maxlength: 60 },
  applicationRef: { type: String, default: '', trim: true, maxlength: 80 },
  listingPrice: { type: Number, default: null, min: 0 },
  realizedGainLoss: { type: Number, default: null },
  notes: { type: String, default: '', trim: true, maxlength: 400 },
  linkedTransactionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction',
    default: null
  },
  // Set true for historical/imported sold IPOs whose profit is already in the user's ledger
  // so the Log Gain button stays hidden and never double-counts bank balance.
  gainRecordedManually: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true, optimisticConcurrency: true });

IpoSchema.pre('validate', function () {
  if (this.openDate && this.closeDate && this.closeDate < this.openDate) {
    this.invalidate('closeDate', 'Close date cannot be earlier than open date');
  }
  if (this.allotmentDate && this.listingDate && this.listingDate < this.allotmentDate) {
    this.invalidate('listingDate', 'Listing date cannot be earlier than allotment date');
  }
});

IpoSchema.index({ user: 1, status: 1, mandateStatus: 1 });
IpoSchema.index({ user: 1, createdAt: -1 });
IpoSchema.index(
  { user: 1, linkedTransactionId: 1 },
  { unique: true, partialFilterExpression: { linkedTransactionId: { $type: 'objectId' } } }
);

module.exports = mongoose.model('Ipo', IpoSchema);
