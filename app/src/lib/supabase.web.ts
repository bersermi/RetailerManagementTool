// ============================================================================
// THE ONE SUPABASE CLIENT, ON A COMPUTER. `supabase.ts` is the phone's, and its header
// holds the rules both keep. What differs, and why:
//
//   - THE SESSION LIVES IN THE BROWSER'S OWN `localStorage`, so there is no SQLite to
//     install and no address to polyfill.
//   - ⚠️ `detectSessionInUrl: true`, WITH PKCE: here there IS a page, and Google returns to
//     it with a one-time `code` (`@/lib/navegador`). The client trades it as it starts and
//     takes it out of the address. The code is worth nothing without the verifier this same
//     browser kept, so a link sent by somebody else signs nobody in.
//   - THE RENEWAL FOLLOWS THE WINDOW by itself: supabase-js listens to the page's own
//     visibility, so there is no `AppState` listener.
// ============================================================================

import { createClient } from '@supabase/supabase-js';

import { readSupabaseEnv } from '@/lib/env';
import { withLimit } from '@/lib/plazo';

const env = readSupabaseEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

export const SUPABASE_URL = env.url;
export const SUPABASE_PUBLISHABLE_KEY = env.publishableKey;

export const supabase = createClient(env.url, env.publishableKey, {
  auth: {
    storage: globalThis.localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
  global: { fetch: withLimit(fetch) },
});
