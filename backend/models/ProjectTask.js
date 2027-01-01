const mongoose = require('mongoose');

const ProjectTaskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'Project',
      index: true,
    },
    phase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectPhase',
      default: null,
    },
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectVendor',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: 200,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    priority: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Medium',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    // Optional link to main LifeOS Tasks (which auto-syncs to Google Calendar/Tasks!)
    linkedTaskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
  },
  { timestamps: true }
);

ProjectTaskSchema.index({ user: 1, project: 1, isCompleted: 1, dueDate: 1 });
ProjectTaskSchema.index({ user: 1, phase: 1 }, { partialFilterExpression: { phase: { $type: 'objectId' } } });
ProjectTaskSchema.index({ user: 1, vendor: 1 }, { partialFilterExpression: { vendor: { $type: 'objectId' } } });
ProjectTaskSchema.index({ user: 1, linkedTaskId: 1 }, { partialFilterExpression: { linkedTaskId: { $type: 'objectId' } } });

module.exports = mongoose.model('ProjectTask', ProjectTaskSchema);
