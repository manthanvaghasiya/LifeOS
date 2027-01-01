/**
 * Startup environment validator using Zod.
 * Validates critical runtime config before traffic is served (fail-fast in production).
 */
const { z } = require('zod');

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z.string().min(10, 'MONGO_URI must be a valid MongoDB connection string'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  CLIENT_URL: z.string().optional().default('http://localhost:5173'),
  OWNER_EMAIL: z.string().email().optional(),
  MONGO_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

const validateEnv = (rawEnv = process.env) => {
  const parsed = EnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`);
    return { ok: false, issues, data: null };
  }
  return { ok: true, issues: [], data: parsed.data };
};

module.exports = { EnvSchema, validateEnv };
