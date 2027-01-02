const ActivityEvent = require('../models/ActivityEvent');
const { logger } = require('../utils/logger');

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const SKIP_PATHS = [
  /^\/api\/activity/i,
  /^\/api\/auth\/pin\/verify/i,
  /^\/api\/auth\/refresh/i,
  /^\/api\/ai\/(ask|jarvis|quick-capture|multi-capture|daily-brief|scan-receipt)/i,
  /^\/api\/crm-bridge/i,
  /^\/api\/health\/sync/i, // Avoid noisy 2-min automatic Health Connect background pings
];

const MODULE_MAP = [
  { rx: /^\/api\/transactions/i, module: 'finance', label: 'Transaction', route: '/transactions' },
  { rx: /^\/api\/khata/i, module: 'khata', label: 'Khata', route: '/transactions?tab=khata' },
  { rx: /^\/api\/budgets/i, module: 'budgets', label: 'Budget', route: '/transactions?tab=budgets' },
  { rx: /^\/api\/recurring/i, module: 'bills', label: 'Bill / SIP', route: '/transactions?tab=bills' },
  { rx: /^\/api\/reconcile/i, module: 'finance', label: 'Reconcile', route: '/transactions' },
  { rx: /^\/api\/assets/i, module: 'investments', label: 'Portfolio', route: '/assets' },
  { rx: /^\/api\/ipos/i, module: 'ipos', label: 'IPO', route: '/assets?tab=ipos' },
  { rx: /^\/api\/tasks/i, module: 'tasks', label: 'Task', route: '/routine?tab=tasks' },
  { rx: /^\/api\/habits/i, module: 'habits', label: 'Habit', route: '/habits' },
  { rx: /^\/api\/routines/i, module: 'routine', label: 'Routine', route: '/routine' },
  { rx: /^\/api\/goals/i, module: 'goals', label: 'Goal', route: '/routine?tab=goals' },
  { rx: /^\/api\/health/i, module: 'health', label: 'Health', route: '/health' },
  { rx: /^\/api\/projects/i, module: 'projects', label: 'My Flat / Project', route: '/projects' },
  { rx: /^\/api\/notes/i, module: 'notes', label: 'Note', route: '/notes' },
  { rx: /^\/api\/calendar/i, module: 'calendar', label: 'Calendar', route: '/calendar' },
  { rx: /^\/api\/users/i, module: 'settings', label: 'Settings', route: '/settings' },
  { rx: /^\/api\/ai\/keys/i, module: 'settings', label: 'AI Keys', route: '/settings' },
  { rx: /^\/api\/auth/i, module: 'auth', label: 'Security', route: '/settings' },
];

const getIstDateKey = (date = new Date()) => {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
};

const formatInr = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return '';
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

const resolveActionLabel = (method, path) => {
  const p = path.toLowerCase();
  if (p.includes('/link-finance')) return 'Linked Bank';
  if (p.includes('/settle')) return 'Settled';
  if (p.includes('/toggle')) return 'Toggled';
  if (p.includes('/water/quick')) return 'Logged Water';
  if (p.includes('/sleep/action')) return 'Sleep Action';
  if (p.includes('/log')) return 'Logged';
  if (p.includes('/import')) return 'Imported';
  if (p.includes('/snapshot')) return 'Saved Snapshot';
  if (p.includes('/refresh')) return 'Refreshed';
  if (p.includes('/restore')) return 'Restored';
  if (p.includes('/logout-all')) return 'Logged Out All';
  if (p.includes('/pin')) return 'Updated PIN';
  if (method === 'POST') return 'Added';
  if (method === 'PUT' || method === 'PATCH') return 'Updated';
  if (method === 'DELETE') return 'Deleted';
  return 'Action';
};

const extractSafeMeta = (body = {}, path = '') => {
  if (!body || typeof body !== 'object') return {};
  const meta = {};
  if (typeof body.amount === 'number' || (typeof body.amount === 'string' && /^\d+(\.\d+)?$/.test(body.amount))) {
    meta.amount = Number(body.amount);
  }
  if (typeof body.deltaMl === 'number') meta.deltaMl = body.deltaMl;
  if (typeof body.paymentMode === 'string') meta.paymentMode = body.paymentMode.slice(0, 20);
  if (typeof body.bankAccountName === 'string' && body.bankAccountName.trim()) {
    meta.bank = body.bankAccountName.trim().slice(0, 40);
  }
  if (typeof body.category === 'string' && body.category.trim()) meta.category = body.category.trim().slice(0, 40);
  if (typeof body.entryType === 'string') meta.entryType = body.entryType.slice(0, 20);
  if (typeof body.month === 'string' && /^\d{4}-\d{2}$/.test(body.month)) meta.month = body.month;
  if (typeof body.title === 'string' && body.title.trim()) meta.title = body.title.trim().slice(0, 80);
  if (typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(body.date)) meta.targetDate = body.date.slice(0, 10);
  if (path.toLowerCase().includes('/auth/login')) delete meta.amount;
  return meta;
};

const buildSummary = (info, action, body = {}, path = '') => {
  const b = body && typeof body === 'object' ? body : {};
  const p = path.toLowerCase();

  if (p.includes('/water/quick')) {
    return `Logged ${b.deltaMl || 250}ml water`;
  }
  if (p.includes('/sleep/action')) {
    return b.action === 'sleep_start' ? 'Started sleep timer' : 'Logged morning wake-up';
  }
  if (p.includes('/link-finance')) {
    const dest = b.paymentMode === 'Cash' ? 'Cash' : (b.bankAccountName || 'Bank');
    return `Synced Khata entry with ${dest}`;
  }
  if (p.includes('/settle')) {
    const dest = b.paymentMode === 'Cash' ? 'Cash' : (b.bankAccountName || 'Bank');
    return `Settled Khata party via ${dest}`;
  }
  if (p.includes('/auth/logout-all')) {
    return 'Revoked all active sessions';
  }
  if (p.includes('/auth/pin')) {
    return `${action} App PIN lock`;
  }

  const name = String(b.title || b.name || b.partyName || b.label || b.companyName || '').trim().slice(0, 70);
  const amt = formatInr(b.amount || b.openingAmount || b.monthlyLimit);
  const where = b.bankAccountName || (b.paymentMode === 'Cash' ? 'Cash' : '');
  const parts = [`${action} ${info.label}`];
  if (name) parts.push(`· ${name}`);
  if (amt) parts.push(`(${amt}${where ? ` · ${where}` : ''})`);
  else if (b.entryType) parts.push(`(${b.entryType})`);
  return parts.join(' ').slice(0, 220);
};

const extractEntityId = (path = '') => {
  const match = path.match(/([a-f0-9]{24})/i);
  return match ? match[1] : null;
};

const activityTracker = (req, res, next) => {
  if (!WRITE_METHODS.has(req.method)) return next();

  const startMs = Date.now();
  const rawPath = String(req.originalUrl || req.path || '').split('?')[0];
  if (!rawPath.startsWith('/api/')) return next();
  if (SKIP_PATHS.some((rx) => rx.test(rawPath))) return next();

  // Snapshot minimal safe payload before route handlers mutate req.body
  const safeBody = req.body && typeof req.body === 'object' ? { ...req.body } : {};

  res.on('finish', () => {
    try {
      if (res.statusCode >= 400) return;
      const userId = req.user?.id || req.user?._id;
      if (!userId) return;

      const info = MODULE_MAP.find((m) => m.rx.test(rawPath)) || {
        module: 'other',
        label: 'Item',
        route: '/',
      };
      const action = resolveActionLabel(req.method, rawPath);
      const summary = buildSummary(info, action, safeBody, rawPath);
      const now = new Date();

      ActivityEvent.create({
        user: userId,
        dateKey: getIstDateKey(now),
        module: info.module,
        method: req.method,
        action,
        summary,
        entityId: extractEntityId(rawPath),
        route: info.route,
        path: rawPath.slice(0, 160),
        statusCode: res.statusCode,
        durationMs: Date.now() - startMs,
        meta: extractSafeMeta(safeBody, rawPath),
      }).catch((err) => {
        logger.warn('ActivityEvent write failed (non-fatal)', { path: rawPath, err: err?.message });
      });
    } catch {
      // Never affect user responses
    }
  });

  return next();
};

module.exports = { activityTracker, getIstDateKey };
