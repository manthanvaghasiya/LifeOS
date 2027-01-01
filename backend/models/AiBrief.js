const mongoose = require('mongoose');

const AiBriefSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD (IST)
      required: true,
      trim: true,
      maxlength: 12,
      match: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
    },
    period: {
      type: String,
      enum: ['morning', 'evening'],
      required: true,
    },
    headline: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    bullets: {
      type: [
        {
          text: { type: String, required: true, trim: true, maxlength: 220 },
          tag: { type: String, default: 'Focus', trim: true, maxlength: 24 },
          route: { type: String, default: '', trim: true, maxlength: 120 },
        },
      ],
      default: [],
    },
    focusTip: {
      type: String,
      default: '',
      trim: true,
      maxlength: 260,
    },
    tone: {
      type: String,
      enum: ['positive', 'steady', 'alert'],
      default: 'steady',
    },
    model: {
      type: String,
      default: '',
      trim: true,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

AiBriefSchema.index({ user: 1, date: 1, period: 1 }, { unique: true });

module.exports = mongoose.model('AiBrief', AiBriefSchema);
