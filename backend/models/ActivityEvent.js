const mongoose = require('mongoose');

/**
 * ActivityEvent — Date/time-first chronological sequence log of every action taken in LifeOS.
 * Written asynchronously post-response so it adds zero latency and never blocks user actions.
 */
const ActivityEventSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dateKey: {
      type: String, // YYYY-MM-DD in IST for exact day-by-day replay
      required: true,
      index: true,
    },
    module: {
      type: String,
      required: true,
      enum: [
        'finance', 'khata', 'budgets', 'bills', 'investments', 'ipos',
        'tasks', 'habits', 'routine', 'goals', 'health', 'projects',
        'notes', 'calendar', 'settings', 'auth', 'other',
      ],
      index: true,
    },
    method: {
      type: String,
      enum: ['POST', 'PUT', 'PATCH', 'DELETE'],
      required: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    entityId: {
      type: String,
      default: null,
      maxlength: 64,
    },
    route: {
      type: String,
      default: '/',
      maxlength: 120,
    },
    path: {
      type: String,
      default: '',
      maxlength: 160,
    },
    statusCode: {
      type: Number,
      default: 200,
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    reversedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

ActivityEventSchema.index({ user: 1, dateKey: -1, createdAt: -1 });
ActivityEventSchema.index({ user: 1, module: 1, createdAt: -1 });
ActivityEventSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityEvent', ActivityEventSchema);
