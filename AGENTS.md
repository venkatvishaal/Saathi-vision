# Rules for every coding agent

Saathi is a web app for first-time women founders in small-town India. She talks about a problem in Tamil or English. Saathi checks her numbers, finds the real cause, plays a story from a founder who solved it, connects her live to a real person, and asks on day 5 whether it worked. The live connection and the day 5 check make this entry different. Protect them.

It runs free for the first 100 users. It is written so that growing means changing plans and settings, not code.

## Stack (versions are pinned in package.json)
Next.js 16.5.3, React 19.3.1, TypeScript 7.1.2, Tailwind CSS 4.3.5, Zod 4.6.7, Supabase (Postgres, anonymous sign-in, Realtime, Storage, Cron), Vercel. AI: Gemini, then Groq, through the `openai` client. Speech and translation: Sarvam. Tests: Vitest 5.1.2, Playwright 1.66.1. Node 22 or newer.

## Commands
| Do | Run |
|---|---|
| Install | `npm install` |
| Start | `npm run dev` |
| Types, tests, build | `npm run check` |
| Browser test | `npm run e2e` |
| Database test | `PGURL=... bash supabase/tests/run.sh` on an empty Postgres 16 |

## Who owns what
| Folder | Owner |
|---|---|
| `src/server`, `src/lib`, `src/text`, `src/app` except the two below, `supabase`, `tests/e2e` | A |
| `src/rules`, `src/app/loan`, `eval`, `tests/load` | B |
| `src/stories`, `src/ui`, `src/app/team`, `content`, `deck` | C |

Work only in your owner's folders. `src/contracts.ts`, `docs/API.md` and `supabase/migrations` are shared: agree with the other two before any change, and never edit a migration that has been applied. Add a new one.

## Hard rules
1. The AI understands words. Code decides. No sum, cause, match or scheme answer comes from an AI reply.
2. Nobody is connected and no story is shared without a recorded yes.
3. The browser only reads its own rows. Every write goes through a route in `src/app/api`, which checks who is asking.
4. `SUPABASE_SECRET_KEY` is used only in `src/server/db.ts`. Start that file with `import "server-only"`.
5. Keep nothing in server memory between requests. State goes in Postgres. This is what lets the app grow.
6. Every message carries a `client_id`, so a retry never makes a copy.
7. Every provider sits behind one file in `src/server/providers`, with a timeout, a daily stop through `spend()`, and a fallback.
8. Money is whole paise. Format it only when showing it.
9. Text a person sees or hears lives in `src/text`, in both languages.
10. No paid service, no new package without a reason in `docs/DECISIONS.md`, no secrets in code, logs or screenshots.
11. Demo people, demo stories and the day 5 jump are labeled wherever they show.

## Working loop
1. Read this file, your `team/<letter>/PROGRESS.md` and the phase file, then only the docs it lists.
2. Reply with a short plan and the files you will change. Wait for a yes.
3. Do one task at a time and run its check before the next.
4. If the same error survives two attempts, stop, say what you tried, and ask.
5. Never weaken a test, never show a made-up result as real, never claim a check you did not run.
6. Run the phase check, update your `PROGRESS.md`, and commit with the given message.
7. Write the phase report in `team/<letter>/reports/`, set the phase to "awaiting approval", and stop. Only the user approves.

## Done means
`npm run check` passes, the phase check was run with its real output in the report, and any sample data is listed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
