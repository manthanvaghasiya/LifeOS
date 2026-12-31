const mongoose = require('mongoose');

const ProjectPhaseSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: [true, 'Phase or room name is required'],
      trim: true,
      maxlength: 100,
    },
    bucket: {
      type: String,
      enum: ['property', 'interior', 'general'],
      default: 'interior',
    },
    estimatedBudget: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'done'],
      default: 'pending',
    },
    order: { type: Number, default: 0 },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 400,
    },
  },
  { timestamps: true }
);

ProjectPhaseSchema.index({ user: 1, project: 1, order: 1 });

module.exports = mongoose.model('ProjectPhase', ProjectPhaseSchema);
