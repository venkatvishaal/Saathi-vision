import { createBrowserClient } from "@supabase/ssr";

// Browser client: publishable key, so it can only read the person's own rows.
export const browserClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
