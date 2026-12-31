const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  title: {
    type: String,
    required: [true, 'Please add a task'],
    trim: true,
    maxlength: 200
  },
  isCompleted: {
    type: Boolean,
    default: false
  },
  isUrgent: {
    type: Boolean,
    default: false
  },
  priority: {
    type: String,
    enum: ['High', 'Medium', 'Low'],
    default: 'Medium'
  },
  dueDate: {
    type: Date,
    default: Date.now
  },
  linkedGoal: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Goal',
    default: null
  },
  // Optional 2-way link to Google Calendar event OR Google Task
  googleEventId: {
    type: String,
    default: null,
    trim: true,
    maxlength: 200
  },
  googleCalendarId: {
    type: String,
    default: null,
    trim: true,
    maxlength: 200
  },
  googleTaskId: {
    type: String,
    default: null,
    trim: true,
    maxlength: 200
  },
  googleTaskListId: {
    type: String,
    default: null,
    trim: true,
    maxlength: 200
  },
  notes: {
    type: String,
    default: '',
    trim: true,
    maxlength: 1000
  },
  syncSource: {
    type: String,
    enum: ['lifeos', 'google_task', 'google_event'],
    default: 'lifeos'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

TaskSchema.index({ user: 1, isCompleted: 1, dueDate: 1 });
TaskSchema.index({ user: 1, linkedGoal: 1 });

module.exports = mongoose.model('Task', TaskSchema);