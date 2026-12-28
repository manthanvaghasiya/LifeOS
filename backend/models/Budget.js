const mongoose = require('mongoose');

const BudgetSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true,
    maxlength: 60
  },
  monthlyLimit: {
    type: Number,
    required: [true, 'Monthly limit is required'],
    min: [1, 'Monthly limit must be greater than 0']
  },
  scope: {
    type: String,
    enum: ['all', 'personal', 'business'],
    default: 'all'
  }
}, { timestamps: true });

BudgetSchema.index({ user: 1, category: 1, scope: 1 }, { unique: true });

module.exports = mongoose.model('Budget', BudgetSchema);
