import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function readEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed === 'MY_SUPABASE_URL' ||
    trimmed === 'your-supabase-anon-key' ||
    trimmed === 'https://your-project-id.supabase.co'
  ) {
    return '';
  }
  return trimmed;
}

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = readEnvValue(import.meta.env.VITE_SUPABASE_URL);
  const anonKey = readEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);
  return Boolean(url && anonKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  const url = readEnvValue(import.meta.env.VITE_SUPABASE_URL);
  const anonKey = readEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

  if (!url || !anonKey) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return cachedClient;
}
