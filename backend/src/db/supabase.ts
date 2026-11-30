import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config.js';

let supabaseClient: SupabaseClient | null = null;

const apiKey = config.SUPABASE_SERVICE_ROLE_KEY || config.SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  config.SUPABASE_URL && apiKey && config.SUPABASE_URL.trim() !== ''
);

if (isSupabaseConfigured) {
  supabaseClient = createClient(config.SUPABASE_URL, apiKey);
  console.log('✅ Supabase Client Connected:', config.SUPABASE_URL);
} else {
  console.log('ℹ️ Supabase not configured in .env; running in local dev mock mode.');
}

export function getSupabase(): SupabaseClient | null {
  return supabaseClient;
}

