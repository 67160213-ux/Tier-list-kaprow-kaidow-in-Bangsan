import { env, isSupabaseConfigured } from '../config/env.js';
import { LocalFileRepository } from './localFileRepo.js';
import { DatabaseRepository } from './repository.js';
import { SupabaseRepository } from './supabaseRepo.js';

export function createRepository(customLocalPath?: string): DatabaseRepository {
  if (!customLocalPath && isSupabaseConfigured) {
    return new SupabaseRepository(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }
  return new LocalFileRepository(customLocalPath || env.LOCAL_DB_FILE || undefined);
}
