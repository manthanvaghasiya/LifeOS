const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
  password: { type: String, required: true },
  mobileNumber: { type: String, default: '', trim: true, maxlength: 20 },
  avatar: { type: String, default: '', maxlength: 350000 },

  // --- PERSONAL ACCESS APPROVAL GATE ---
  approvalStatus: {
    type: String,
    enum: ['approved', 'pending', 'rejected'],
    default: 'approved',
  },
  requestedAt: { type: Date, default: null },
  approvedAt: { type: Date, default: null },

  // --- 30-DAY SESSION + TOKEN REVOCATION + AUTO-LOCK PIN ---
  tokenVersion: { type: Number, default: 0, min: 0 },
  failedLoginAttempts: { type: Number, default: 0, min: 0 },
  loginLockedUntil: { type: Date, default: null },
  appPinHash: { type: String, default: '' },
  appPinEnabled: { type: Boolean, default: false },
  appPinLength: { type: Number, default: 4, enum: [4, 6] },
  appPinFailedAttempts: { type: Number, default: 0, min: 0 },
  appPinLockedUntil: { type: Date, default: null },
  appLockTimeoutSec: { type: Number, default: 0, min: 0 }, // 0 = lock whenever app closes / reopens

  // --- GAMIFICATION STATS ---
  level: { type: Number, default: 1, min: 1 },
  currentXP: { type: Number, default: 0, min: 0 },
  requiredXP: { type: Number, default: 100, min: 1 }, // XP needed for next level

  // --- CUSTOM CATEGORIES (User-specific, persisted to DB) ---
  customCategories: {
    expense: { type: [String], default: [] },
    income: { type: [String], default: [] },
    investmentTypes: { type: [String], default: [] },
    bankAccounts: { type: [String], default: [] }
  },

  // Tracks whether default business daily routine items have been seeded
  routineInitialized: { type: Boolean, default: false }
}, { timestamps: true, optimisticConcurrency: true });

module.exports = mongoose.model('User', UserSchema);