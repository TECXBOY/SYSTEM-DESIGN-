import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;

export function friendlyAuthError(error) {
  const message = String(error?.message || "");
  if (/invalid login|invalid credentials/i.test(message)) return "Email or password is not correct.";
  if (/already registered|already exists/i.test(message)) return "An account already exists with that email.";
  if (/email.*confirmed/i.test(message)) return "Confirm your email before signing in.";
  if (/rate limit/i.test(message)) return "Too many attempts. Wait a few minutes and try again.";
  return "We could not complete that request. Check the details and try again.";
}
