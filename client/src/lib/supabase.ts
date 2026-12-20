import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// ProductPulse intentionally runs in local demo mode when these public values are absent.
// Only the browser-safe anon key belongs here; Gemini and other secrets stay server-side.
export const supabase: SupabaseClient | null = url && anonKey && !url.includes("YOUR_PROJECT_REF")
  ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

export const isSupabaseConfigured = Boolean(supabase);

export type AuthUser = User;
