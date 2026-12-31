import "server-only";
import { createClient } from "@supabase/supabase-js";

// The only place the secret key is read. It skips every row rule, so never import this from the browser.
export const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
