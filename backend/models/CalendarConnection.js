const mongoose = require('mongoose');

const EncryptedFieldSchema = new mongoose.Schema(
  {
    iv: { type: String, required: true },
    tag: { type: String, required: true },
    data: { type: String, required: true },
  },
  { _id: false }
);

const CalendarConnectionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
      unique: true,
      index: true,
    },
    mode: {
      type: String,
      enum: ['oauth', 'ics', 'none'],
      default: 'none',
    },
    // Connected Google identity (OAuth mode)
    googleEmail: { type: String, default: '', trim: true, maxlength: 160 },
    googleName: { type: String, default: '', trim: true, maxlength: 120 },
    googlePicture: { type: String, default: '', trim: true, maxlength: 400 },
    // AES-256-GCM encrypted credentials — never returned in standard queries
    encryptedAccessToken: { type: EncryptedFieldSchema, default: null, select: false },
    encryptedRefreshToken: { type: EncryptedFieldSchema, default: null, select: false },
    tokenExpiresAt: { type: Date, default: null },
    scope: { type: String, default: '' },
    // Secret Google Calendar iCal URL (read-only fallback mode), encrypted at rest
    encryptedIcsUrl: { type: EncryptedFieldSchema, default: null, select: false },
    icsLabel: { type: String, default: 'Google Calendar (iCal)', trim: true, maxlength: 80 },
    // User display & sync preferences
    selectedCalendarIds: { type: [String], default: ['primary'] },
    defaultCalendarId: { type: String, default: 'primary', trim: true, maxlength: 200 },
    timeZone: { type: String, default: 'Asia/Kolkata', trim: true, maxlength: 80 },
    syncPreferences: {
      showGoogleEvents: { type: Boolean, default: true },
      showTasks: { type: Boolean, default: true },
      showSips: { type: Boolean, default: true },
      showBills: { type: Boolean, default: true },
      showIpos: { type: Boolean, default: true },
      showGoals: { type: Boolean, default: true },
    },
    lastSyncedAt: { type: Date, default: null },
    lastSyncError: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CalendarConnection', CalendarConnectionSchema);
