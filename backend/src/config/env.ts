import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z.string().default('*'),
  ADMIN_ACCESS_TOKEN: z.string().min(8).default('bangsaen-owner-dev-token'),
  OPENBOT_API_KEY: z.string().min(8).default('openbot-nong-krok-secret-key'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  SUPABASE_STORAGE_BUCKET: z.string().default('restaurant-photos'),
  LLM_PROVIDER: z.enum(['rule-engine', 'openai', 'gemini', 'openrouter']).default('rule-engine'),
  LLM_API_KEY: z.string().optional().default(''),
  LLM_MODEL: z.string().default('gemini-2.5-flash'),
  LLM_BASE_URL: z.string().optional().default(''),
  LOCAL_DB_FILE: z.string().optional().default(''),
  ENABLE_OSM_SEARCH: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v !== 'false'),
});

export const env = EnvSchema.parse(process.env);

export const isSupabaseConfigured = Boolean(
  env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
);
