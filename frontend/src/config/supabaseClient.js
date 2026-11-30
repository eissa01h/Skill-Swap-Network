import { createClient } from '@supabase/supabase-js';

// Designated administrator email
export const ADMIN_EMAIL = 'eissa.ej05@gmail.com';
export const ADMIN_EMAILS = [ADMIN_EMAIL];

export function isAdminEmail(email) {
  if (!email) return false;
  const clean = String(email).trim().toLowerCase();
  return clean === ADMIN_EMAIL.toLowerCase();
}

export function determineUserRole(email) {
  return isAdminEmail(email) ? 'ROLE_ADMIN' : 'ROLE_USER';
}

const env = import.meta.env || {};

const supabaseUrl = (
  env.VITE_SUPABASE_URL ||
  env.NEXT_PUBLIC_SUPABASE_URL ||
  env.REACT_APP_SUPABASE_URL ||
  ''
).trim();

const supabaseAnonKey = (
  env.VITE_SUPABASE_ANON_KEY ||
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  env.REACT_APP_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  !supabaseUrl.includes('<') &&
  !supabaseAnonKey.includes('<') &&
  supabaseUrl.startsWith('http')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    },
  })
  : null;

if (!isSupabaseConfigured) {
  console.warn(
    '[Skill Swap Network] Supabase environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) are not set. Running with local client persistence.'
  );
}
