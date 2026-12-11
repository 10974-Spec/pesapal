import { z } from 'zod';
const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  FEE_TOLERANCE_MINOR: z.coerce.number().int().min(0).default(20000),
  DATE_WINDOW_DAYS: z.coerce.number().int().min(0).default(3),
  CONFIDENCE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.6),
  MAX_ROWS: z.coerce.number().int().min(1).default(10000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
  LOG_LEVEL: z.string().default('info'),
});
export type AppConfig = z.infer<typeof EnvSchema>;
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) throw new Error(`Invalid environment: ${parsed.error.message}`);
  return parsed.data;
}
export const config = loadConfig();
export const corsOrigins = (c: AppConfig) => c.CORS_ORIGINS.split(',').map(s=>s.trim()).filter(Boolean);
