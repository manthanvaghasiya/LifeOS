const mongoose = require('mongoose');

const KhataEntrySchema = new mongoose.Schema({
  // 'receivable' = billed client / you gave (+balance, You Will Get)
  // 'payable'    = vendor bill / you owe (-balance, You Will Give)
  // 'payment_in' = payment received from party (-balance)
  // 'payment_out'= payment made to party (+balance)
  entryType: {
    type: String,
    enum: ['receivable', 'payable', 'payment_in', 'payment_out'],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: [0.01, 'Amount must be greater than 0']
  },
  amountPaise: {
    type: Number,
    default: null,
    min: [1, 'amountPaise must be >= 1'],
    validate: {
      validator: (v) => v === null || v === undefined || Number.isSafeInteger(v),
      message: 'amountPaise must be an integer'
    }
  },
  date: {
    type: Date,
    default: Date.now
  },
  dueDate: {
    type: Date,
    default: null
  },
  note: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300
  },
  paymentMode: {
    type: String,
    enum: ['Bank', 'Cash', null],
    default: null
  },
  bankAccountName: {
    type: String,
    default: null,
    trim: true
  },
  linkedTransactionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction',
    default: null
  }
}, { timestamps: true });

const KhataPartySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  name: {
    type: String,
    required: [true, 'Party name is required'],
    trim: true,
    maxlength: 120
  },
  phone: {
    type: String,
    default: '',
    trim: true,
    maxlength: 30
  },
  partyType: {
    type: String,
    enum: ['client', 'vendor', 'other'],
    default: 'client'
  },
  notes: {
    type: String,
    default: '',
    trim: true,
    maxlength: 400
  },
  entries: {
    type: [KhataEntrySchema],
    default: []
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true, optimisticConcurrency: true });

KhataPartySchema.index({ user: 1, name: 1 });
KhataPartySchema.index({ user: 1, 'entries.linkedTransactionId': 1 }, { sparse: true });

module.exports = mongoose.model('KhataParty', KhataPartySchema);
