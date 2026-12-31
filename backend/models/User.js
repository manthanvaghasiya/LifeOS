const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
  password: { type: String, required: true },
  avatar: { type: String, default: '', maxlength: 350000 },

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
  routineInitialized: { type: Boolean, default: false },

  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);