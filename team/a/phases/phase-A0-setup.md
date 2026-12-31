# Phase A0: setup and risk test

Goal: the starter is live on Vercel with the real database, and one Tamil voice note is understood.
Raises: removes the biggest risk: accounts, speech and live updates
When: 29 Dec, evening
Time box: 3 hours. If it overruns, cut: the iPhone check
Depends on: none

## Human tasks first
- Create the GitHub repo, unzip this kit into it, push, invite B and C. They are waiting for this.
- Create Supabase, Vercel, Gemini, Groq and Sarvam accounts. No card. Follow "Set up" in `docs/DEPLOYMENT.md`.
- Read your real Gemini limit in AI Studio and set `GEMINI_DAILY_CALLS` to 80 percent of it.
- Record 5 seconds of Tamil on a phone, in the browser if you can.

## Read
`docs/DEPLOYMENT.md`, `docs/API.md` sections 1, 4 and 8, `docs/SECURITY.md`

## May change
`scripts/`, `src/server`, `src/lib`, `vercel.json`, dashboards

Everything else is off limits, above all `src/contracts.ts` and applied migrations.

## Tasks
1. Push the starter to `main`, connect Vercel, set every name in `.env.example`.
   Check: `/api/health` on the live link shows an empty `missing` list
2. Apply both migrations with `npx supabase db push`.
   Check: in the dashboard, all 12 tables show row security on, Cron lists 3 jobs, and the advisors show no errors
3. `src/server/db.ts` (starts with `import "server-only"`, uses the secret key) and `src/lib/supabase.ts` (browser, publishable key). `scripts/risk-live.ts`: sign in two anonymous people, insert a message for one with the server key.
   Check: only that person's private channel hears it, and the other is refused
4. `scripts/risk-speech.ts`: send the recording to `https://api.sarvam.ai/speech-to-text` (header `api-subscription-key`, fields `file`, `model=saaras:v4`, `mode=transcribe`, `language_code=ta-IN`). It takes at most 30 seconds. Try a Chrome recording (webm) and a Safari one (mp4).
   Check: the text is right for each file type you have
5. In the same script, speak one Tamil sentence through `https://api.sarvam.ai/text-to-speech` with `model=bulbul:v3`, `language_code=ta-IN`. The reply has base64 audio in `audios[0]`. Try `output_audio_codec` mp3, then wav at 16000. Choose a voice with B and C.
   Check: it plays in Chrome and Safari. Write the format and voice in `docs/DECISIONS.md`
6. `scripts/risk-ai.ts`: send "I sell pickles for ninety rupees and need a loan" through the `openai` client to Gemini (base URL `https://generativelanguage.googleapis.com/v1beta/openai/`) and Groq (`https://api.groq.com/openai/v1`), asking for the `Understood` form.
   Check: both pass the Zod check with `asked_for` money

## Phase check
- The live link opens on a phone.
- All three risk scripts pass. Sarvam used is under Rs 5.
- B and C have cloned the repo, and `npm run check` passes for them.

## Stop and ask if
- Any service asks for a card.
- Sarvam gives no free credit.
- The real Gemini limit is under 100 a day.

## Fallback
No Sarvam credit: use the browser's own speech recognition in Chrome for Tamil, and typing elsewhere. Say so in the video.

## Commit
`chore: live starter, database and risk tests`

## Phase report
Write `team/a/reports/phase-A0.md`, one page: what was built, files, checks with real output, what works, changes from the plan, sample data left, free quota used, hours. Then stop and wait for approval.

## Prompt status
Final. Ready to paste.

## Build prompt
```
You are a senior TypeScript engineer on Saathi. Read AGENTS.md, team/a/PROGRESS.md and team/a/phases/phase-A0-setup.md, then only the docs that phase lists.

I am person A. Work only in the folders under "May change".

Goal: the starter is live on Vercel with the real database, and one Tamil voice note is understood.

First reply with a short plan and the files you will change, and wait for my yes. Do one task at a time and run its check before the next. Use PROVIDERS=fake unless a check says real. If the same error survives two attempts, stop and tell me what you tried.

At the end: run npm run check and the phase check, update team/a/PROGRESS.md, commit, write the phase report with the real output, list what is not done, and stop. Do not start the next phase.
```

## Review prompt
```
You did not write this code. Review phase A0 of Saathi against team/a/phases/phase-A0-setup.md, AGENTS.md, docs/API.md and docs/SECURITY.md. Run npm run check and the phase check yourself. Look for: decisions or sums taken from the AI, routes that trust an ID sent by the browser, state kept in server memory, the secret key outside src/server/db.ts, text outside src/text, faked or unlabeled results, skipped tests, and work outside the folders. List findings by severity with file and line. Do not fix anything.
```
