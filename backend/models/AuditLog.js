const mongoose = require('mongoose');

/**
 * Immutable, tamper-evident security audit log using a SHA-256 hash chain.
 * Each entry hashes (prevHash + canonical event payload) so retroactive tampering breaks verification.
 */
const AuditLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      index: true,
    },
    outcome: {
      type: String,
      enum: ['success', 'failure', 'blocked'],
      default: 'success',
    },
    ip: {
      type: String,
      default: '',
      maxlength: 80,
    },
    userAgent: {
      type: String,
      default: '',
      maxlength: 240,
    },
    requestId: {
      type: String,
      default: '',
      maxlength: 80,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    prevHash: {
      type: String,
      required: true,
      maxlength: 64,
    },
    entryHash: {
      type: String,
      required: true,
      unique: true,
      maxlength: 64,
    },
  },
  { timestamps: true }
);

// Prevent accidental mutation through Mongoose save hooks
AuditLogSchema.pre('findOneAndUpdate', function () {
  throw new Error('AuditLog records are immutable.');
});
AuditLogSchema.pre('updateOne', function () {
  throw new Error('AuditLog records are immutable.');
});
AuditLogSchema.pre('deleteOne', function () {
  throw new Error('AuditLog records are immutable.');
});

AuditLogSchema.index({ user: 1, createdAt: -1 });
AuditLogSchema.index({ action: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', AuditLogSchema);
