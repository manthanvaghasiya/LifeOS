const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const dns = require('dns');
const dotenv = require('dotenv');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Load environment variables from backend/.env first, then fallback to root .env if present
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config();

const app = express();

// Trust the hosting proxy (Render/Vercel) so rate limiting sees the real client IP
app.set('trust proxy', 1);

// Security HTTP headers
app.use(helmet());

app.use(express.json({ limit: '6mb' }));

// --- CORS: only allow our own frontend(s) ---
// Set CLIENT_URL in .env, comma-separated for multiple origins.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const capacitorOrigins = ['https://localhost', 'capacitor://localhost', 'http://localhost'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients, allowedOrigins, Capacitor native WebViews, or any Vercel domain
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        capacitorOrigins.includes(origin) ||
        origin.endsWith('vercel.app')
      ) {
        return callback(null, true);
      }
      // If not allowed, just pass false so it fails standard CORS, instead of throwing a 500 error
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

// Keep Alive Route
app.get('/ping', (req, res) => {
  res.send('Pong! Server is awake.');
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
      socketTimeoutMS: 30000,
      maxPoolSize: 5,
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

// ROUTES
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
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;