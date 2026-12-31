const mongoose = require('mongoose');

const SnapshotHoldingSchema = new mongoose.Schema(
  {
    assetName: { type: String, required: true, trim: true, maxlength: 120 },
    assetClass: { type: String, default: 'Other', maxlength: 40 },
    subCategory: { type: String, default: 'Other', maxlength: 40 },
    broker: { type: String, default: 'Other', maxlength: 40 },
    tickerOrIsin: { type: String, default: '', maxlength: 40 },
    unitType: { type: String, default: 'units', maxlength: 20 },
    quantity: { type: Number, default: 0 },
    avgBuyPrice: { type: Number, default: null },
    unitPrice: { type: Number, default: null },
    investedAmount: { type: Number, default: 0 },
    currentValue: { type: Number, default: 0 },
    pnl: { type: Number, default: 0 },
  },
  { _id: false }
);

const PortfolioSnapshotSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    month: {
      type: String, // "YYYY-MM"
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    label: { type: String, default: '', trim: true, maxlength: 40 },
    capturedAt: { type: Date, default: Date.now },

    totalInvested: { type: Number, default: 0 },
    totalValue: { type: Number, default: 0 },
    unrealizedPnL: { type: Number, default: 0 },
    unrealizedPnLPct: { type: Number, default: 0 },

    mutualFundInvested: { type: Number, default: 0 },
    mutualFundValue: { type: Number, default: 0 },
    equityInvested: { type: Number, default: 0 },
    equityValue: { type: Number, default: 0 },
    metalsInvested: { type: Number, default: 0 },
    metalsValue: { type: Number, default: 0 },

    sipMonthlyPlan: { type: Number, default: 0 },
    realizedIpoMonth: { type: Number, default: 0 },
    realizedIpoCumulative: { type: Number, default: 0 },

    holdingsCount: { type: Number, default: 0 },
    holdings: { type: [SnapshotHoldingSchema], default: [] },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

PortfolioSnapshotSchema.index({ user: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('PortfolioSnapshot', PortfolioSnapshotSchema);
