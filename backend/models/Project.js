const mongoose = require('mongoose');

const PlannedPaymentSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Payment label is required'],
      trim: true,
      maxlength: 140,
    },
    amount: {
      type: Number,
      required: [true, 'Planned amount is required'],
      min: 0,
    },
    mode: {
      type: String,
      enum: ['bank', 'check', 'cash', 'estimate', 'other'],
      default: 'other',
    },
    phaseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectPhase',
      default: null,
    },
    dueNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 220,
    },
    isPaid: {
      type: Boolean,
      default: false,
    },
    paidTxId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true, timestamps: true }
);

const ProjectSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: 140,
    },
    type: {
      type: String,
      enum: ['home', 'software', 'business', 'custom'],
      default: 'home',
    },
    status: {
      type: String,
      enum: ['planning', 'active', 'paused', 'completed'],
      default: 'active',
    },
    subtitle: {
      type: String,
      default: '',
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 600,
    },
    totalBudget: {
      type: Number,
      default: 0,
      min: 0,
    },
    plannedPayments: {
      type: [PlannedPaymentSchema],
      default: [],
    },
    startDate: { type: Date, default: Date.now },
    targetDate: { type: Date, default: null },
    color: { type: String, default: '#2563EB', trim: true, maxlength: 20 },
  },
  { timestamps: true }
);

ProjectSchema.index({ user: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Project', ProjectSchema);
