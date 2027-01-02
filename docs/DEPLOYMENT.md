# Free setup and running it

## Free limits (checked 29 December 2026)
| Service | Free limit | One session uses | Room for |
|---|---|---|---|
| Vercel Hobby | 1 million function calls a month, 4.5 MB per request, non-commercial use | 60 | About 16,000 a month |
| Supabase database | 500 MB | About 30 KB | About 16,000 |
| Supabase Realtime | 200 people connected, 2 million messages a month | 120 | About 16,000 a month |
| Supabase Storage | 1 GB | About 1.3 MB, deleted after 48 hours | About 800 at a time |
| Gemini Flash-Lite | Reported 500 calls a day. Google does not publish it, so read yours in AI Studio | 14 | About 35 a day |
| Groq | Reported 100 calls a day per model | 14 | About 7 a day, backup only |
| Sarvam | Rs 100 credit once | About Rs 12 with full voice | **About 6, after saving fixed phrases** |

Session figures are our estimates. **Supabase pauses a free project after a week without use.** Open the app every 3 days until 20 January. No account needs a card.

## Making Sarvam last
1. Fixed phrases are spoken once and kept in Storage under `tts/{hash}`. Everyone reuses them.
2. In a chat where both people speak the same language, the recording is passed on as it is. That costs nothing.
3. Test with `PROVIDERS=fake`. The daily stop is Rs 15.
4. When it runs out, the phone's own voice is used, and typing always works. Never open extra accounts for more credit.

## Set up (A)
1. Supabase: new project in Frankfurt. Authentication, Sign In: turn on anonymous sign-ins. Authentication, Rate Limits: raise anonymous sign-ins so a whole room of judges on one Wi-Fi can join. Realtime, Settings: turn off "Allow public access". Integrations: turn on Cron.
2. `npx supabase login`, `npx supabase link`, `npx supabase db push`. Then run the advisors in the dashboard and fix any warning.
3. Vercel: import the repo, set every name from `.env.example`, and keep the Frankfurt region (`fra1`, already set in `vercel.json`) so the server sits next to the database. Preview deployments use `PROVIDERS=fake`.
4. Add a daily Vercel cron for `/api/cron/tidy` in `vercel.json`.
5. Open `/api/health`. `missing` must be empty.

The two migrations grant access to the browser on purpose. Since 30 October 2026 Supabase no longer does that for new tables.

## Growing past 100 people
Change these in the dashboards, not in code: Supabase plan, Vercel plan, billing on Gemini and Sarvam, and the three `_DAILY_` values. Then add phone login and push notifications.

## Undo and clean up
Vercel: promote the last good deployment. Database: add a new migration that reverses the change. After the finale: delete people, revoke keys, delete the project.
