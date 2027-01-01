const mongoose = require('mongoose');

const GoalSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    required: [true, 'Please add a goal title'],
    trim: true,
    maxlength: 200
  },
  type: {
    type: String,
    enum: ['Long Term', 'Short Term', 'Life Development'],
    default: 'Long Term'
  },
  lifeArea: {
    type: String,
    enum: [
      'Career & Business',
      'Health & Fitness',
      'Wealth & Finance',
      'Skills & Learning',
      'Communication',
      'Mindset & Habits',
      'Relationships',
      'General',
    ],
    default: 'General'
  },
  notes: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300
  },
  deadline: {
    type: Date,
    required: function () {
      return this.type !== 'Life Development';
    },
    default: null
  },
  // Tracks completion and auto-removal after 24 hours
  isCompleted: {
    type: Boolean,
    default: false
  },
  completedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

GoalSchema.index({ user: 1, isCompleted: 1, deadline: 1 });
GoalSchema.index({ user: 1, isCompleted: 1, completedAt: 1 });

module.exports = mongoose.model('Goal', GoalSchema);