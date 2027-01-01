const mongoose = require('mongoose');

/**
 * DB-enforced once-per-month execution lock for RecurringItem (SIP / Bill / Subscription / Income).
 * Guarantees zero double-logging even under concurrent clicks or network retries.
 */
const RecurringExecutionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recurringItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecurringItem',
      required: true,
    },
    month: {
      type: String, // "YYYY-MM"
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, 'amountPaise must be >= 1'],
      validate: {
        validator: Number.isSafeInteger,
        message: 'amountPaise must be an integer',
      },
    },
    executedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

RecurringExecutionSchema.index(
  { user: 1, recurringItem: 1, month: 1 },
  { unique: true }
);
RecurringExecutionSchema.index({ user: 1, transactionId: 1 });

module.exports = mongoose.model('RecurringExecution', RecurringExecutionSchema);
