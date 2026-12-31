export const dynamic = "force-dynamic";

export function GET() {
  const need = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY",
    "GEMINI_API_KEY", "GROQ_API_KEY", "SARVAM_API_KEY", "TEAM_TOKEN", "CRON_SECRET"];
  return Response.json({ status: "ok", missing: need.filter((name) => !process.env[name]) });
}
