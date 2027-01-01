const mongoose = require('mongoose');

const AssetSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  assetName: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    default: 'Other'
  },
  assetClass: {
    type: String,
    enum: ['Equity', 'Mutual Fund', 'Gold ETF', 'Silver ETF', 'Index Fund', 'Liquid Fund', 'Physical Gold', 'Other'],
    default: 'Other'
  },
  subCategory: {
    type: String,
    enum: ['Index', 'Mid-Cap', 'Flexi-Cap', 'Small-Cap', 'Sectoral', 'Liquid', 'Large-Cap', 'Other'],
    default: 'Other'
  },
  broker: {
    type: String,
    enum: ['Groww', 'ICICI Direct', 'Physical / Bank', 'Other'],
    default: 'Other'
  },
  tickerOrIsin: {
    type: String,
    default: '',
    trim: true,
    maxlength: 40
  },
  unitType: {
    type: String,
    enum: ['shares', 'units', 'grams'],
    default: 'units'
  },
  avgBuyPrice: {
    type: Number,
    default: null,
    min: 0
  },
  unitPrice: {
    type: Number,
    default: null,
    min: 0
  },
  investedAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  currentValue: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  targetPurchasePrice: {
    type: Number,
    default: null,
    min: 0
  },
  quantity: {
    type: Number,
    default: 1,
    min: 0
  },
  notes: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300
  },
  priceHistory: [
    {
      date: {
        type: Date,
        required: true,
        default: Date.now
      },
      recordedPrice: {
        type: Number,
        required: true,
        min: 0
      },
      unitPrice: {
        type: Number,
        default: null,
        min: 0
      }
    }
  ],
  deletedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true, optimisticConcurrency: true });

AssetSchema.index({ user: 1, broker: 1, assetClass: 1 });
AssetSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Asset', AssetSchema);
