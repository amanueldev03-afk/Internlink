// Validates and exports typed environment variables using Zod.
import 'dotenv/config';
import { z } from 'zod';

const optionalString = z
  .string()
  .optional()
  .transform((value) => (value && value.trim().length > 0 ? value.trim() : undefined));

const optionalUrl = z
  .string()
  .optional()
  .transform((value) => (value && value.trim().length > 0 ? value.trim() : undefined))
  .pipe(z.url().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required (Neon PostgreSQL connection string)')
    .refine(
      (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
      'DATABASE_URL must start with postgres:// or postgresql://',
    ),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, 'BETTER_AUTH_SECRET must be at least 32 characters (run: openssl rand -base64 32)'),
  BETTER_AUTH_URL: z.url('BETTER_AUTH_URL must be a valid URL').default('http://localhost:3001'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),

  // Optional integrations — validated when configured so the server boots cleanly in Milestone 1.
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
  ARCJET_KEY: optionalString,
  AI_SERVICE_URL: optionalUrl.default('http://localhost:8000'),
  INTERNAL_SERVICE_SECRET: optionalString,

  // Optional seed overrides (used only by src/db/seed.ts).
  SEED_ADMIN_EMAIL: z.email().default('admin@internlink.edu'),
  SEED_ADMIN_PASSWORD: optionalString,
  SEED_ADMIN_NAME: z.string().min(1).default('System Administrator'),
});

const parsed = envSchema.safeParse({
  ...process.env,
  PORT: process.env.PORT ?? process.env.API_PORT,
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? process.env.WEB_URL,
});

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = parsed.data;
export type Env = typeof env;
