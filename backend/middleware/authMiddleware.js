const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];

      if (!token || token === 'undefined' || token === 'null') {
        return res.status(401).json({ message: 'Not authorized, invalid token' });
      }

      if (!process.env.JWT_SECRET) {
        console.error('CRITICAL: JWT_SECRET is not configured.');
        return res.status(500).json({ message: 'Server configuration error: JWT_SECRET is missing' });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      const user = await User.findById(decoded.id).select('-password -appPinHash');

      if (!user) {
        return res.status(401).json({ message: 'Not authorized, user not found' });
      }

      // Token revocation check (backward-compatible for legacy tokens before tv=0)
      const tokenVersion = Number(user.tokenVersion) || 0;
      const claimVersion = decoded.tv === undefined ? 0 : Number(decoded.tv);
      if (claimVersion !== tokenVersion) {
        return res.status(401).json({ message: 'Session revoked. Please sign in again.' });
      }

      // Zero-Trust: immediately block revoked/pending non-owner accounts even with an existing JWT
      const ownerEmail = (process.env.OWNER_EMAIL || 'manthanvaghasiya07@gmail.com').toLowerCase().trim();
      const isOwner = String(user.email || '').toLowerCase().trim() === ownerEmail;
      if (!isOwner && user.approvalStatus && user.approvalStatus !== 'approved') {
        return res.status(403).json({ message: 'Account access is not approved.' });
      }

      req.user = user;
      req.isOwner = isOwner;
      return next();
    } catch (error) {
      console.error('Auth verification error:', error.name);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  return res.status(401).json({ message: 'Not authorized, no token' });
};

const requireOwner = (req, res, next) => {
  if (!req.user || !req.isOwner) {
    return res.status(403).json({ message: 'Owner access only.' });
  }
  return next();
};

module.exports = { protect, requireOwner };