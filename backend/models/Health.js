const mongoose = require('mongoose');

const WorkoutEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Gym', 'Walk', 'Run', 'Yoga', 'Sports', 'Cycle', 'Stretch', 'Other'],
      default: 'Gym',
    },
    title: { type: String, trim: true, maxlength: 120, default: '' },
    durationMin: { type: Number, min: 0, max: 600, default: 30 },
    intensity: {
      type: String,
      enum: ['Light', 'Moderate', 'High'],
      default: 'Moderate',
    },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    loggedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const SupplementEntrySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    time: { type: String, trim: true, maxlength: 20, default: '' },
    taken: { type: Boolean, default: false },
  },
  { _id: true }
);

const HealthSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    // Core hydration
    waterMl: { type: Number, default: 0, min: 0 },
    waterGoalMl: { type: Number, default: 3000, min: 500 },
    lastWaterLoggedAt: { type: Date, default: null },

    // Core sleep + alarm auto-log
    sleepHours: { type: Number, default: 0, min: 0, max: 24 },
    sleepGoalHours: { type: Number, default: 7.5, min: 4, max: 14 },
    bedTime: { type: String, default: '', trim: true, maxlength: 12 },
    wakeTime: { type: String, default: '', trim: true, maxlength: 12 },
    sleepQuality: { type: Number, default: 0, min: 0, max: 5 },
    sleepAutoStartAt: { type: Date, default: null },

    // Steps & distance (real Health Connect distanceKm when synced)
    totalSteps: { type: Number, default: 0, min: 0 },
    dailyStepGoal: { type: Number, default: 10000, min: 500 },
    distanceKm: { type: Number, default: null, min: 0 },

    // Auto-sync provenance (Google Fit / Health Connect)
    lastSyncedSource: {
      type: String,
      enum: ['', 'manual', 'health_connect', 'google_fit'],
      default: '',
    },
    lastHealthSyncAt: { type: Date, default: null },

    // Workouts
    workoutDuration: { type: Number, default: 0, min: 0 },
    workoutGoalMin: { type: Number, default: 45, min: 5 },
    workouts: { type: [WorkoutEntrySchema], default: [] },

    // Energy, mood, stress & desk recovery
    mood: { type: Number, default: 0, min: 0, max: 5 },
    energyLevel: { type: Number, default: 0, min: 0, max: 5 },
    stressLevel: { type: Number, default: 0, min: 0, max: 5 },
    deskBreaks: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '', trim: true, maxlength: 800 },

    // Daily supplement / medicine checklist
    supplements: { type: [SupplementEntrySchema], default: [] },

    // Body weight (optional)
    weight: { type: Number, default: null, min: 20, max: 350 },

    // Legacy calorie fields retained for backward compatibility & future Nutrition Checker
    dailyCalorieGoal: { type: Number, default: 2000, min: 0 },
    caloriesConsumed: { type: Number, default: 0, min: 0 },
    caloriesBurned: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// Ensure only one health record exists per user per day
HealthSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Health', HealthSchema);
