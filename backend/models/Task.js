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
  // Optional link to an important Webiox Tech CRM meeting (zero-duplicate upsert)
  crmLeadId: {
    type: String,
    default: null,
    trim: true,
    maxlength: 80
  },
  // Optional unique meeting ID from CRM so 1 client can have multiple meetings (call + demo + close)
  crmEventId: {
    type: String,
    default: null,
    trim: true,
    maxlength: 120
  },
  crmUrl: {
    type: String,
    default: null,
    trim: true,
    maxlength: 300
  },
  crmPhone: {
    type: String,
    default: '',
    trim: true,
    maxlength: 40
  },
  crmEmail: {
    type: String,
    default: '',
    trim: true,
    maxlength: 160
  },
  meetingTime: {
    type: String,
    default: '',
    trim: true,
    maxlength: 20
  },
  meetingMode: {
    type: String,
    enum: ['call', 'meet', 'in_person', 'other', ''],
    default: ''
  },
  meetingDurationMin: {
    type: Number,
    default: 30,
    min: 10,
    max: 480
  },
  meetingLocation: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300
  },
  // Recurring weekly schedule (0=Sun..6=Sat) & smart follow-up reminder
  recurrenceDays: {
    type: [Number],
    default: [],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
      message: 'recurrenceDays values must be integers between 0 (Sun) and 6 (Sat)'
    }
  },
  scheduledTime: {
    type: String,
    default: '',
    trim: true,
    maxlength: 20
  },
  followUpReminderTime: {
    type: String,
    default: '',
    trim: true,
    maxlength: 20
  },
  lastCompletedDate: {
    type: String,
    default: '',
    trim: true,
    maxlength: 12,
    match: /^(\d{4}-\d{2}-\d{2})?$/
  },
  syncSource: {
    type: String,
    enum: ['lifeos', 'google_task', 'google_event'],
    default: 'lifeos'
  }
}, { timestamps: true });

TaskSchema.index({ user: 1, isCompleted: 1, dueDate: 1 });
TaskSchema.index({ user: 1, linkedGoal: 1 });
TaskSchema.index({ user: 1, crmLeadId: 1 }, { sparse: true });
TaskSchema.index({ user: 1, crmEventId: 1 }, { sparse: true });
TaskSchema.index({ user: 1, googleEventId: 1 }, { sparse: true });
TaskSchema.index({ user: 1, googleTaskId: 1 }, { sparse: true });

module.exports = mongoose.model('Task', TaskSchema);