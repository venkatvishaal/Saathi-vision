# Phase A1: talking to Saathi

Goal: a founder opens the link, taps Tamil, speaks her problem, and Saathi answers aloud with the next question.
Raises: Accessibility, GenAI at the core
When: 30 Dec
Time box: 6 hours. If it overruns, cut: the "repeat" command
Depends on: A0

## Human tasks first
- Test the microphone on a real phone, on mobile data.

## Read
`docs/API.md` sections 1 to 4, 8 and 9, `docs/DESIGN.md`

## May change
`src/server`, `src/app` (not `loan` or `team`), `src/lib`, `src/text`, `tests`

Everything else is off limits, above all `src/contracts.ts` and applied migrations.

## Tasks
1. `src/server/session.ts` (`requirePerson()` from cookies), `src/server/feed.ts` (`addMessage`, idempotent on `client_id`; `getState`), and routes `join`, `state`, `say`, `choose`.
   Check: a repeated `clientId` gives one message, and no session gives 401
2. `src/server/providers/`: `speech.ts`, `llm.ts`, each with real and fake versions, a timeout of 12 seconds, one retry, `spend()` before each call, and the fallbacks in `docs/ARCHITECTURE.md`. Fixed phrases are kept in Storage under `tts/`.
   Check: unit tests for 429, timeout and daily stop
3. `src/server/understand.ts`: mask names and long digits, call the AI, check with `Understood`, else fall back to buttons. Digits and button taps never call the AI.
   Check: a bad reply never gets through
4. Route `voice`: check type and size, store the file, turn it into text, then handle it as `say`. Route `audio/[messageId]`: only for the owner, link good for 60 seconds.
   Check: a PDF gives 400, and another person's audio gives 403
5. `src/server/steps/`: a table with one function per step. This phase: `PROBLEM`, `FIELD`, `PLACE`. Text comes from `src/text/ta.ts` and `en.ts`, and a test checks both have the same keys.
   Check: typed run in both languages
6. The first screen and the founder screen from `docs/DESIGN.md`: record, listen, buttons, type instead, send again, live updates with the 4-second backup. Add `public/manifest.webmanifest`.
   Check: works at 360 and 1280 px, and with the keyboard alone

## Phase check
- On a phone, in Tamil, by voice only: problem, field and place.
- A reply is heard in under 8 seconds. Write the real time.
- Close the page and reopen it: the conversation is still there.

## Stop and ask if
- Replies take over 15 seconds.
- The microphone fails on a common phone.

## Fallback
Show the text first and let the voice follow.

## Commit
`feat: talk to saathi in tamil and english`

## Phase report
Write `team/a/reports/phase-A1.md`, one page: what was built, files, checks with real output, what works, changes from the plan, sample data left, free quota used, hours. Then stop and wait for approval.

## Prompt status
Draft. It is made final when the phase it depends on is approved.

## Build prompt
```
You are a senior TypeScript engineer on Saathi. Read AGENTS.md, team/a/PROGRESS.md and team/a/phases/phase-A1-voice.md, then only the docs that phase lists.

I am person A. Work only in the folders under "May change".

Goal: a founder opens the link, taps Tamil, speaks her problem, and Saathi answers aloud with the next question.

First reply with a short plan and the files you will change, and wait for my yes. Do one task at a time and run its check before the next. Use PROVIDERS=fake unless a check says real. If the same error survives two attempts, stop and tell me what you tried.

At the end: run npm run check and the phase check, update team/a/PROGRESS.md, commit, write the phase report with the real output, list what is not done, and stop. Do not start the next phase.
```

## Review prompt
```
You did not write this code. Review phase A1 of Saathi against team/a/phases/phase-A1-voice.md, AGENTS.md, docs/API.md and docs/SECURITY.md. Run npm run check and the phase check yourself. Look for: decisions or sums taken from the AI, routes that trust an ID sent by the browser, state kept in server memory, the secret key outside src/server/db.ts, text outside src/text, faked or unlabeled results, skipped tests, and work outside the folders. List findings by severity with file and line. Do not fix anything.
```
