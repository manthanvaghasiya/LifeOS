const mongoose = require('mongoose');

const EncryptedPayloadSchema = new mongoose.Schema(
  {
    iv: { type: String, required: true },
    tag: { type: String, required: true },
    data: { type: String, required: true },
  },
  { _id: false }
);

const AiKeyEntrySchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 60, default: '' },
    last4: { type: String, required: true, maxlength: 8 },
    // AES-256-GCM encrypted API key — NEVER stored plaintext, NEVER sent to frontend
    encryptedKey: { type: EncryptedPayloadSchema, required: true },
    fingerprint: { type: String, required: true }, // SHA-256 hash to prevent duplicate keys
    isDisabled: { type: Boolean, default: false },
    isInvalid: { type: Boolean, default: false },
    exhaustedUntil: { type: Date, default: null },
    consecutive429s: { type: Number, default: 0 },
    successCount: { type: Number, default: 0 },
    errorCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: null },
    lastError: { type: String, default: '', maxlength: 200 },
  },
  { _id: true, timestamps: true }
);

const AiKeyPoolSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
      ref: 'User',
      index: true,
    },
    keys: {
      type: [AiKeyEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AiKeyPool', AiKeyPoolSchema);
