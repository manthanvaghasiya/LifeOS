const mongoose = require('mongoose');

const HabitLogEntrySchema = new mongoose.Schema({
  value: {
    type: Number,
    default: null
  },
  text: {
    type: String,
    default: ''
  },
  completed: {
    type: Boolean,
    default: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const HabitSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    required: [true, 'Please add a habit title'],
    trim: true,
    maxlength: 160
  },
  // Monthly goal in days (e.g., 21 days/month)
  target: {
    type: Number,
    default: 21,
    min: 1,
    max: 31
  },
  // Tracking mode:
  // - 'boolean': classic Done / Not Done check-in
  // - 'target': build up to a daily goal (value >= dailyTarget), e.g. Drink Water
  // - 'limit': stay under / reduce below a daily limit (value <= dailyTarget), e.g. Decrease Instagram Time
  // - 'text': daily text note / log entry
  trackingType: {
    type: String,
    enum: ['boolean', 'target', 'limit', 'text'],
    default: 'boolean'
  },
  dailyTarget: {
    type: Number,
    default: null
  },
  unit: {
    type: String,
    default: '',
    trim: true,
    maxlength: 30
  },
  // Time-of-day section grouping: 'morning' | 'anytime' | 'night'
  timeOfDay: {
    type: String,
    enum: ['morning', 'anytime', 'night'],
    default: 'anytime'
  },
  // Per-date logs keyed by "YYYY-MM-DD"
  logs: {
    type: Map,
    of: HabitLogEntrySchema,
    default: {}
  },
  // Stores completed dates like ["2023-11-28", "2023-11-29"]
  completedDates: {
    type: [String],
    default: []
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Habit', HabitSchema);