// Cookie-less Supabase client for public reads (games, leaderboard).
// Safe inside "use cache": it never touches cookies() or headers().
// Read-only by convention: writes go through lib/supabase/server.ts.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export function createPublicClient(): SupabaseClient<Database> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url) throw new Error("Missing env var NEXT_PUBLIC_SUPABASE_URL");
  if (!key)
    throw new Error("Missing env var NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
