const mongoose = require('mongoose');

const BusinessRoutineSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    required: [true, 'Please add a routine or task title'],
    trim: true,
    maxlength: 160
  },
  // 'daily' = recurring daily business checklist; 'general' = one-off general business task
  kind: {
    type: String,
    enum: ['daily', 'general'],
    default: 'daily'
  },
  category: {
    type: String,
    default: 'Operations',
    trim: true,
    maxlength: 40
  },
  note: {
    type: String,
    default: '',
    trim: true,
    maxlength: 500
  },
  // Optional internal app shortcut (e.g. '/transactions' for Khata, '/notes' for leads)
  linkPath: {
    type: String,
    default: '',
    trim: true,
    maxlength: 120
  },
  order: {
    type: Number,
    default: 0
  },
  scheduledTime: {
    type: String,
    default: '',
    trim: true,
    maxlength: 24
  },
  timeSlot: {
    type: String,
    enum: ['morning', 'afternoon', 'evening', ''],
    default: ''
  },
  // General task fields
  priority: {
    type: String,
    enum: ['High', 'Medium', 'Low'],
    default: 'Medium'
  },
  dueDate: {
    type: Date,
    default: null
  },
  isCompleted: {
    type: Boolean,
    default: false
  },
  completedAt: {
    type: Date,
    default: null
  },
  // Daily routine tracking keyed by local "YYYY-MM-DD"
  completedDates: {
    type: [String],
    default: []
  },
  dailyNotes: {
    type: Map,
    of: String,
    default: {}
  }
}, {
  timestamps: true
});

BusinessRoutineSchema.index({ user: 1, kind: 1, order: 1 });

module.exports = mongoose.model('BusinessRoutine', BusinessRoutineSchema);
