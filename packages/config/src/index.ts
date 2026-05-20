import { z } from 'zod';

export const envSchema = z.object({
  // App
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),

  // Database
  DATABASE_URL: z.string().url().startsWith('postgresql://'),

  // Redis
  REDIS_URL: z.string().url().startsWith('redis://'),

  // JWT
  JWT_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),

  // Password Hashing
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(20).default(12),

  // CORS
  CORS_ORIGINS: z.string().default('http://localhost:3001'),

  // Frontend URL — used in password-reset emails
  FRONTEND_URL: z.string().url().default('http://localhost:3001'),

  // File Uploads
  UPLOAD_DIR: z.string().default('./uploads'),

  // Pricing Cache
  PRICE_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(300),

  // Worker Schedules
  INGESTION_CRON: z.string().default('0 */6 * * *'),
  FORECAST_CRON: z.string().default('0 2 * * 0'),
  ALERT_CRON: z.string().default('*/15 * * * *'),
});

export type EnvConfig = z.infer<typeof envSchema>;

/**
 * Validates environment variables against the schema.
 * Throws a descriptive error if validation fails.
 */
export function validateEnv(env: Record<string, unknown>): EnvConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Environment validation failed:\n${formatted}`);
  }
  return result.data;
}
