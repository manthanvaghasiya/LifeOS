const mongoose = require('mongoose');

const ProjectVendorSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: [true, 'Contractor / vendor name is required'],
      trim: true,
      maxlength: 120,
    },
    role: {
      type: String,
      default: '',
      trim: true,
      maxlength: 80,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
      maxlength: 30,
    },
    quotedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

ProjectVendorSchema.index({ user: 1, project: 1, createdAt: -1 });

module.exports = mongoose.model('ProjectVendor', ProjectVendorSchema);
