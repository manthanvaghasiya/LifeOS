const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const dns = require('dns');
const crypto = require('crypto');
const dotenv = require('dotenv');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { sanitizeInput } = require('./middleware/sanitize');
const { isTrustedOrigin } = require('./utils/security');
const { logger } = require('./utils/logger');
const { validateEnv } = require('./config/env');

// Load environment variables from backend/.env first, then fallback to root .env if present
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config();

// Fail-fast env validation (logs structured diagnostics immediately on boot)
const envCheck = validateEnv(process.env);
if (!envCheck.ok) {
  logger.error('Invalid environment configuration', { issues: envCheck.issues });
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Startup aborted: ${envCheck.issues.join('; ')}`);
  }
}

const app = express();

// Trust the hosting proxy (Render/Vercel) so rate limiting sees the real client IP
app.set('trust proxy', 1);
app.set('etag', 'weak');

// Security HTTP headers (Zero-Trust defaults: HSTS, X-Frame-Options DENY, strict referrer)
app.use(
  helmet({
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Request correlation ID + structured slow-request logger
app.use((req, res, next) => {
  const incomingId = String(req.headers['x-request-id'] || '').trim();
  const requestId = /^[a-zA-Z0-9._-]{8,64}$/.test(incomingId) ? incomingId : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startNs = process.hrtime.bigint();
  const origEnd = res.end;
  res.end = function (...args) {
    const ms = Number(process.hrtime.bigint() - startNs) / 1e6;
    if (!res.headersSent) {
      res.setHeader('X-Response-Time', `${ms.toFixed(1)}ms`);
    }
    if (ms > 500 && req.path !== '/ping' && req.path !== '/health') {
      logger.warn('Slow HTTP request', {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(ms),
      });
    }
    return origEnd.apply(this, args);
  };
  next();
});

app.use(express.json({ limit: '6mb' }));
app.use(sanitizeInput);
// Lock down API JSON responses with a strict zero-script CSP
app.use('/api', (_req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

// --- CORS: only allow our own frontend(s) ---
// Set CLIENT_URL in .env, comma-separated for multiple origins.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (isTrustedOrigin(origin, allowedOrigins)) {
        return callback(null, true);
      }
      // Deny untrusted origins cleanly without leaking stack traces
      return callback(null, false);
    },
    credentials: true,
  })
);

// --- Rate limiting ---
// General limiter for the whole API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Stricter limiter for auth routes (brute-force / signup-spam protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { message: 'Too many attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/auth', authLimiter);

// Dedicated rate limiter for inbound CRM webhook
const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/crm-bridge/sync-meeting', webhookLimiter);

// Keep Alive / Liveness Probe (never blocks on DB)
app.get('/ping', (req, res) => {
  res.send('Pong! Server is awake.');
});

app.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.status(200).json({
    status: 'ok',
    service: 'lifeos-api',
    uptimeSec: Math.round(process.uptime()),
    rssMb: Math.round(mem.rss / (1024 * 1024)),
    timestamp: new Date().toISOString(),
  });
});

// Deep Readiness Probe (verifies live MongoDB connectivity before routing traffic)
app.get('/ready', async (req, res) => {
  try {
    await connectDB();
    await mongoose.connection.db.admin().ping();
    return res.status(200).json({
      status: 'ready',
      db: 'connected',
      readyState: mongoose.connection.readyState,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    logger.error('Readiness probe failed', { requestId: req.requestId, err: err.message });
    return res.status(503).json({
      status: 'not_ready',
      db: 'disconnected',
      readyState: mongoose.connection.readyState,
    });
  }
});

// --- MongoDB Serverless Connection Management ---
// Fail fast if disconnected instead of hanging queries for 10 seconds in buffer
mongoose.set('bufferCommands', false);

let cached = global.mongoose;
if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing. Please set MONGO_URI in your environment variables.');
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 30000,
      maxIdleTimeMS: 30000,
      maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 10,
      minPoolSize: 0,
    };

    const attemptConnect = () => mongoose.connect(process.env.MONGO_URI, opts);

    cached.promise = attemptConnect()
      .catch((error) => {
        // Fallback to public DNS if local router/ISP DNS refuses mongodb+srv SRV lookups
        if (
          process.env.MONGO_URI.startsWith('mongodb+srv://') &&
          /querySrv\s+E(CONNREFUSED|REFUSED|TIMEOUT)/i.test(error.message || '')
        ) {
          console.warn('Local DNS refused SRV lookup, retrying MongoDB connection via 8.8.8.8 / 1.1.1.1...');
          dns.setServers(['8.8.8.8', '1.1.1.1']);
          return attemptConnect();
        }
        throw error;
      })
      .then((conn) => {
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return conn;
      })
      .catch((error) => {
        cached.promise = null;
        cached.conn = null;
        console.error(`MongoDB connection failed: ${error.message}`);
        throw error;
      });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    cached.conn = null;
    throw error;
  }

  return cached.conn;
};

// Initiate connection eagerly
connectDB().catch(() => {});

// Middleware to ensure DB connection is ready before servicing API requests
app.use(async (req, res, next) => {
  // Allow health checks and ping to run without blocking on DB connection
  if (req.path === '/ping' || req.path === '/api/health' || req.path === '/health') {
    return next();
  }

  try {
    await connectDB();
    next();
  } catch (error) {
    return res.status(503).json({
      message:
        'Database connection unavailable. ' +
        (process.env.MONGO_URI
          ? 'Could not connect to MongoDB Atlas. Ensure 0.0.0.0/0 is allowed in Atlas Network Access.'
          : 'MONGO_URI environment variable is not configured.'),
    });
  }
});

// Automatic non-blocking date/time activity sequence logger across all /api write actions
app.use('/api', require('./middleware/activityTracker').activityTracker);

// ROUTES
app.use('/api/activity', require('./routes/activity'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/habits', require('./routes/habits'));
app.use('/api/goals', require('./routes/goals'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/routines', require('./routes/routines'));
app.use('/api/khata', require('./routes/khata'));
app.use('/api/budgets', require('./routes/budgets'));
app.use('/api/ipos', require('./routes/ipos'));
app.use('/api/recurring', require('./routes/recurring'));
app.use('/api/leads', require('./routes/leads'));
app.use('/api/users', require('./routes/users'));
app.use('/api/health', require('./routes/health'));
app.use('/api/assets', require('./routes/assets'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/reconcile', require('./routes/reconcile'));
app.use('/api/calendar', require('./routes/calendar'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/crm-bridge', require('./routes/crmBridge'));

// Standardized 404 & error responses for /api/*
app.use('/api', notFoundHandler);
app.use(errorHandler);

if (process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 5000;
  const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  const shutdown = (signal) => {
    console.log(`[SHUTDOWN] Received ${signal}, draining connections...`);
    server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = app;