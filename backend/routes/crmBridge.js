/**
 * Server-to-Server CRM Bridge route in LifeOS.
 * Pulls read-only Tech Department summary from Webiox Lead Panel (https://leads.webiox.tech)
 * using CRM_BRIDGE_SECRET stored exclusively on the backend.
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');

const CACHE_TTL_MS = 60 * 1000; // 60s cache keeps Dashboard snappy & avoids hammering CRM
let cachedSummary = null;
let cachedAt = 0;

const getConfig = () => {
  const baseUrl = (process.env.CRM_BASE_URL || 'https://leads.webiox.tech').replace(/\/+$/, '');
  const secret = (process.env.CRM_BRIDGE_SECRET || '').trim();
  return { baseUrl, secret, configured: secret.length >= 16 };
};

router.get('/status', protect, (req, res) => {
  const { baseUrl, configured } = getConfig();
  res.json({
    configured,
    department: 'tech',
    crmBaseUrl: baseUrl,
  });
});

router.get('/summary', protect, async (req, res) => {
  const { baseUrl, secret, configured } = getConfig();
  if (!configured) {
    return res.json({
      connected: false,
      configured: false,
      department: 'tech',
      crmBaseUrl: baseUrl,
      reason: 'CRM_BRIDGE_SECRET is not set yet in LifeOS backend environment variables.',
    });
  }

  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  if (!forceRefresh && cachedSummary && Date.now() - cachedAt < CACHE_TTL_MS) {
    return res.json({
      connected: true,
      configured: true,
      cached: true,
      ...cachedSummary,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${baseUrl}/api/bridge/summary`, {
      method: 'GET',
      headers: {
        'X-LifeOS-Key': secret,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      return res.json({
        connected: false,
        configured: true,
        department: 'tech',
        crmBaseUrl: baseUrl,
        reason: errBody?.message || `CRM bridge returned HTTP ${response.status}.`,
      });
    }

    const data = await response.json();
    cachedSummary = data;
    cachedAt = Date.now();

    return res.json({
      connected: true,
      configured: true,
      cached: false,
      ...data,
    });
  } catch (err) {
    return res.json({
      connected: false,
      configured: true,
      department: 'tech',
      crmBaseUrl: baseUrl,
      reason: err.name === 'AbortError' ? 'CRM bridge request timed out.' : (err.message || 'Could not reach CRM bridge.'),
    });
  } finally {
    clearTimeout(timer);
  }
});

module.exports = router;
