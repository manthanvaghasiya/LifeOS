// File: backend/routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect, requireOwner } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validate');
const { z } = require('zod');
const { sendAccessRequestEmail } = require('../services/emailService');
const { escapeHtml, getTrustedBaseUrl } = require('../utils/security');
const { recordAuditEvent } = require('../utils/auditLogger');

const BCRYPT_ROUNDS = 12;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;

const RegisterSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: z.string().trim().email('Please provide a valid email address').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  mobileNumber: z.string().trim().max(20).optional().default(''),
}).strict();

const LoginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').max(160),
  password: z.string().min(1, 'Password is required').max(128),
}).strict();

const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'manthanvaghasiya07@gmail.com').toLowerCase().trim();
const MAX_PIN_ATTEMPTS = 5;

const isValidEmail = (email) =>
  typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const isValidPin = (pin) =>
  typeof pin === 'string' && (/^\d{4}$/.test(pin) || /^\d{6}$/.test(pin));

const isOwnerUser = (user) =>
  Boolean(user?.email && String(user.email).toLowerCase().trim() === OWNER_EMAIL);

const generateToken = (id, tokenVersion = 0) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('Server configuration error: JWT_SECRET environment variable is missing.');
  }
  return jwt.sign({ id, tv: Number(tokenVersion) || 0 }, process.env.JWT_SECRET, {
    expiresIn: '30d',
    algorithm: 'HS256',
  });
};

const generateApprovalToken = (userId, action) =>
  jwt.sign({ userId: String(userId), action, purpose: 'access_approval' }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });

const buildUserResponse = (user, token) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  mobileNumber: user.mobileNumber || '',
  avatar: user.avatar || '',
  level: user.level || 1,
  currentXP: user.currentXP || 0,
  requiredXP: user.requiredXP || 100,
  hasPin: Boolean(user.appPinEnabled && user.appPinHash),
  appPinLength: user.appPinLength || 4,
  appLockTimeoutSec: Number(user.appLockTimeoutSec) || 0,
  isOwner: isOwnerUser(user),
  approvalStatus: user.approvalStatus || 'approved',
  ...(token ? { token } : {}),
});

// @desc    Register a new user (Personal Approval Gate: only OWNER auto-approved)
// @route   POST /api/auth/register
router.post('/register', validateBody(RegisterSchema), async (req, res) => {
  try {
    const { name, email, password, mobileNumber = '' } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Name is required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ message: 'Server configuration error: JWT_SECRET is missing.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const cleanMobile = String(mobileNumber || '').trim().slice(0, 20);
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      if (existing.approvalStatus === 'pending') {
        return res.status(202).json({
          pendingApproval: true,
          message: 'Your access request was already sent! Waiting for owner approval.',
        });
      }
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
    const hashedPassword = await bcrypt.hash(password, salt);
    const isOwner = normalizedEmail === OWNER_EMAIL;

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      mobileNumber: cleanMobile,
      approvalStatus: isOwner ? 'approved' : 'pending',
      requestedAt: isOwner ? null : new Date(),
      approvedAt: isOwner ? new Date() : null,
    });

    await recordAuditEvent({
      req,
      userId: user._id,
      action: isOwner ? 'auth.register.owner' : 'auth.register.pending',
      outcome: 'success',
    });

    if (isOwner) {
      return res.status(201).json(buildUserResponse(user, generateToken(user._id, user.tokenVersion)));
    }

    // Build signed 1-click email Approve/Decline URLs strictly from trusted base URL (blocks Host-Header poisoning)
    const baseUrl = getTrustedBaseUrl(req);
    const approveToken = generateApprovalToken(user._id, 'approve');
    const rejectToken = generateApprovalToken(user._id, 'reject');

    const emailResult = await sendAccessRequestEmail({
      ownerEmail: OWNER_EMAIL,
      requesterName: user.name,
      requesterEmail: user.email,
      requesterMobile: user.mobileNumber,
      approveUrl: `${baseUrl}/api/auth/approve-request?token=${encodeURIComponent(approveToken)}`,
      rejectUrl: `${baseUrl}/api/auth/approve-request?token=${encodeURIComponent(rejectToken)}`,
    });

    return res.status(202).json({
      pendingApproval: true,
      emailSent: Boolean(emailResult?.sent),
      name: user.name,
      email: user.email,
      mobileNumber: user.mobileNumber,
      message: 'Access request sent to Manthan for approval! Once approved, you can sign in.',
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(400).json({ message: error.message || 'Invalid user data' });
  }
});

// @desc    1-Click signed email approval link handler
// @route   GET /api/auth/approve-request?token=...
router.get('/approve-request', async (req, res) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.status(400).send('<h3>Invalid approval link.</h3>');
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.purpose !== 'access_approval' || !['approve', 'reject'].includes(payload.action)) {
      return res.status(400).send('<h3>Invalid approval token.</h3>');
    }

    const user = await User.findById(payload.userId);
    if (!user) return res.status(404).send('<h3>Request not found.</h3>');

    user.approvalStatus = payload.action === 'approve' ? 'approved' : 'rejected';
    if (payload.action === 'approve') user.approvedAt = new Date();
    await user.save();

    const color = payload.action === 'approve' ? '#10b981' : '#ef4444';
    const label = payload.action === 'approve' ? 'Approved' : 'Declined';
    return res.send(`
      <!doctype html>
      <html><body style="font-family:system-ui,sans-serif;background:#f5f6fa;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
        <div style="background:#fff;padding:32px;border-radius:18px;max-width:420px;text-align:center;box-shadow:0 12px 30px rgba(15,23,42,.08);">
          <div style="width:52px;height:52px;border-radius:999px;background:${color}1f;color:${color};display:inline-flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;">${payload.action === 'approve' ? '✓' : '✕'}</div>
          <h2 style="margin:14px 0 6px;color:#0f172a;">Access ${escapeHtml(label)}</h2>
          <p style="margin:0;color:#475569;font-size:14px;"><strong>${escapeHtml(user.name)}</strong> (${escapeHtml(user.email)}) has been marked as <strong>${escapeHtml(label)}</strong>.</p>
        </div>
      </body></html>
    `);
  } catch {
    return res.status(400).send('<h3>This approval link has expired or is invalid.</h3>');
  }
});

// @desc    Authenticate user & get 30-day JWT token
// @route   POST /api/auth/login
router.post('/login', validateBody(LoginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ message: 'Server configuration error: JWT_SECRET is missing.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    // Per-account brute-force lockout (prevents distributed credential stuffing past IP limits)
    if (user?.loginLockedUntil && new Date(user.loginLockedUntil).getTime() > Date.now()) {
      await recordAuditEvent({ req, userId: user._id, action: 'auth.login.locked', outcome: 'blocked' });
      const waitMin = Math.max(1, Math.ceil((new Date(user.loginLockedUntil).getTime() - Date.now()) / 60000));
      return res.status(423).json({
        message: `Account temporarily locked due to failed attempts. Try again in ${waitMin} min.`,
      });
    }

    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
      if (user) {
        const nextFails = (user.failedLoginAttempts || 0) + 1;
        user.failedLoginAttempts = nextFails;
        if (nextFails >= MAX_LOGIN_ATTEMPTS) {
          user.loginLockedUntil = new Date(Date.now() + LOGIN_LOCK_MS);
        }
        await user.save();
      }
      await recordAuditEvent({
        req,
        userId: user?._id || null,
        action: 'auth.login.failed',
        outcome: 'failure',
      });
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Personal Approval Gate check (owner is always allowed)
    if (!isOwnerUser(user)) {
      if (user.approvalStatus === 'pending') {
        return res.status(403).json({
          pendingApproval: true,
          message: 'Your access request is sent and waiting for Manthan\'s approval.',
        });
      }
      if (user.approvalStatus === 'rejected') {
        return res.status(403).json({
          message: 'Your access request was declined by the owner.',
        });
      }
    }

    // Reset failure counters on valid password login
    if (user.appPinFailedAttempts > 0 || user.failedLoginAttempts > 0 || user.loginLockedUntil) {
      user.appPinFailedAttempts = 0;
      user.failedLoginAttempts = 0;
      user.loginLockedUntil = null;
      await user.save();
    }

    await recordAuditEvent({ req, userId: user._id, action: 'auth.login.success', outcome: 'success' });
    return res.json(buildUserResponse(user, generateToken(user._id, user.tokenVersion)));
  } catch (error) {
    console.error('Login error:', error.name);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// @desc    Revoke ALL active sessions & JWTs for current user (increments tokenVersion)
// @route   POST /api/auth/logout-all
router.post('/logout-all', protect, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { $inc: { tokenVersion: 1 } });
    await recordAuditEvent({ req, userId: req.user.id, action: 'auth.logout_all', outcome: 'success' });
    res.json({ ok: true, message: 'All active sessions have been revoked.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    List pending/recent access requests (Owner only)
// @route   GET /api/auth/access-requests
router.get('/access-requests', protect, requireOwner, async (req, res) => {
  try {
    const requests = await User.find({
      email: { $ne: OWNER_EMAIL },
      approvalStatus: { $in: ['pending', 'rejected'] },
    })
      .select('name email mobileNumber approvalStatus requestedAt createdAt')
      .sort({ createdAt: -1 })
      .lean();

    res.json(requests);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Approve or decline an access request (Owner only)
// @route   POST /api/auth/access-requests/:id
router.post('/access-requests/:id', protect, requireOwner, async (req, res) => {
  try {
    const action = req.body?.action;
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ message: 'Invalid action.' });
    }
    const target = await User.findById(req.params.id);
    if (!target || isOwnerUser(target)) return res.status(404).json({ message: 'Request not found.' });

    target.approvalStatus = action === 'approve' ? 'approved' : 'rejected';
    if (action === 'approve') target.approvedAt = new Date();
    else target.tokenVersion = (target.tokenVersion || 0) + 1; // Immediately revoke any stale JWT
    await target.save();

    await recordAuditEvent({
      req,
      userId: req.user.id,
      action: `auth.access.${action}`,
      outcome: 'success',
      metadata: { targetUserId: String(target._id) },
    });
    res.json({ ok: true, id: target._id, approvalStatus: target.approvalStatus });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Set or update personal 4/6-digit App Lock PIN
// @route   POST /api/auth/pin/setup
router.post('/pin/setup', protect, async (req, res) => {
  try {
    const { pin, lockTimeoutSec = 0 } = req.body || {};
    const cleanPin = String(pin || '').trim();
    if (!isValidPin(cleanPin)) {
      return res.status(400).json({ message: 'PIN must be exactly 4 or 6 digits.' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
    user.appPinHash = await bcrypt.hash(cleanPin, salt);
    user.appPinEnabled = true;
    user.appPinLength = cleanPin.length;
    user.appPinFailedAttempts = 0;
    user.appPinLockedUntil = null;
    user.appLockTimeoutSec = Math.max(0, Math.min(3600, Number(lockTimeoutSec) || 0));
    await user.save();
    await recordAuditEvent({ req, userId: user._id, action: 'auth.pin.setup', outcome: 'success' });

    res.json({
      hasPin: true,
      appPinLength: user.appPinLength,
      appLockTimeoutSec: user.appLockTimeoutSec,
      message: 'App Lock PIN saved!',
    });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Could not save PIN.' });
  }
});

// @desc    Update auto-lock timeout preference without changing PIN
// @route   PUT /api/auth/pin/preferences
router.put('/pin/preferences', protect, async (req, res) => {
  try {
    const timeout = Math.max(0, Math.min(3600, Number(req.body?.lockTimeoutSec) || 0));
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { appLockTimeoutSec: timeout } },
      { new: true }
    ).select('appPinEnabled appPinLength appLockTimeoutSec');
    res.json({
      hasPin: Boolean(user?.appPinEnabled),
      appPinLength: user?.appPinLength || 4,
      appLockTimeoutSec: user?.appLockTimeoutSec || 0,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Disable personal App Lock PIN (rate-limited by appPinFailedAttempts to block brute-force)
// @route   POST /api/auth/pin/disable
router.post('/pin/disable', protect, async (req, res) => {
  try {
    const { currentPin, password } = req.body || {};
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    let verified = false;
    if (password && user.password) {
      verified = await bcrypt.compare(String(password), user.password);
    } else if (currentPin && user.appPinHash) {
      if ((user.appPinFailedAttempts || 0) >= MAX_PIN_ATTEMPTS) {
        return res.status(423).json({
          forcePasswordLogin: true,
          message: 'Too many wrong PIN attempts. Disable using your account password.',
        });
      }
      verified = await bcrypt.compare(String(currentPin), user.appPinHash);
      if (!verified) {
        user.appPinFailedAttempts = (user.appPinFailedAttempts || 0) + 1;
        await user.save();
        const remaining = Math.max(0, MAX_PIN_ATTEMPTS - user.appPinFailedAttempts);
        return res.status(remaining === 0 ? 423 : 400).json({
          remainingAttempts: remaining,
          message: remaining === 0
            ? 'PIN locked after too many wrong attempts. Use your password.'
            : `Incorrect PIN. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`,
        });
      }
    }
    if (!verified) {
      return res.status(400).json({ message: 'Incorrect PIN or password.' });
    }

    user.appPinHash = '';
    user.appPinEnabled = false;
    user.appPinFailedAttempts = 0;
    user.appPinLockedUntil = null;
    await user.save();

    res.json({ hasPin: false, message: 'App Lock PIN disabled.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// @desc    Verify personal App Lock PIN (auto-forces password login after 5 wrong tries)
// @route   POST /api/auth/pin/verify
router.post('/pin/verify', protect, async (req, res) => {
  try {
    const cleanPin = String(req.body?.pin || '').trim();
    const user = await User.findById(req.user.id);
    if (!user || !user.appPinEnabled || !user.appPinHash) {
      return res.json({ unlocked: true, hasPin: false });
    }

    if (user.appPinFailedAttempts >= MAX_PIN_ATTEMPTS) {
      return res.status(423).json({
        unlocked: false,
        forcePasswordLogin: true,
        message: 'Too many wrong PIN attempts. Please sign in with your password.',
      });
    }

    const ok = await bcrypt.compare(cleanPin, user.appPinHash);
    if (!ok) {
      user.appPinFailedAttempts = (user.appPinFailedAttempts || 0) + 1;
      await user.save();
      const remaining = Math.max(0, MAX_PIN_ATTEMPTS - user.appPinFailedAttempts);
      if (remaining === 0) {
        return res.status(423).json({
          unlocked: false,
          forcePasswordLogin: true,
          remainingAttempts: 0,
          message: 'Too many wrong PIN attempts. Please sign in with your password.',
        });
      }
      return res.status(401).json({
        unlocked: false,
        remainingAttempts: remaining,
        message: `Wrong PIN. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`,
      });
    }

    if (user.appPinFailedAttempts > 0) {
      user.appPinFailedAttempts = 0;
      await user.save();
    }

    res.json({ unlocked: true });
  } catch (err) {
    res.status(500).json({ message: err.message || 'PIN verification failed.' });
  }
});

module.exports = router;
