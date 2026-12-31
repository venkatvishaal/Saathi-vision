# Phase A3: live connection

Goal: two phones talk through Saathi, each in her own language, and neither sees a phone number.
Raises: Originality, Human-centered design, Accessibility
When: 31 Dec to 1 Jan
Time box: 8 hours. If it overruns, cut: the sharing form on the helper screen (C adds stories instead)
Depends on: A2

## Human tasks first
- A second person with a second phone for an hour. C gives you the first verified helper.

## Read
`docs/API.md` sections 2, 3, 4 and 7, `docs/SECURITY.md`

## May change
`src/server`, `src/app` (not `loan` or `team`), `src/text`, `tests`

Everything else is off limits, above all `src/contracts.ts` and applied migrations.

## Tasks
1. Helper sign-up and screen: work, place, years, "I am free now" for 1 hour, requests, accept, not now, share a story. New helpers are unverified.
   Check: done in under a minute
2. `src/server/match.ts`: one query with a limit of 200, then the pure function `rankHelpers` as in `docs/API.md` section 7.
   Check: tests: local question puts the district first, know-how the best score, unverified never appears, money needs a banker
3. Steps `PERSON_YES` and `ASKING`: request, consent, then offers, in that order. Send each helper a `request` message. Nobody to ask means `NOBODY_FREE` at once.
   Check: the order is tested
4. Route `helper/answer` calls `accept_offer`. Late helpers are told kindly.
   Check: two helpers accept together: one 200, one 409
5. `src/server/chat.ts`: each note goes into both feeds. Same language: pass the recording on. Different: text, translate, and voice made when it is played. Mask long digits. The safety line comes first. Route `chat/end`, with report.
   Check: tests for both paths and for the mask
6. After the chat: thank the helper, add to `helped_count`, and offer a draft story from her own words only.
   Check: the draft is unapproved and has none of the founder's words

## Phase check
- Two phones, Tamil and English, three notes each way.
- One same-language chat that spends no speech credit.
- Nobody accepts: the founder hears so within about 3 and a half minutes.

## Stop and ask if
- One note takes over 10 seconds to arrive.
- A person sees a message that is not hers. Stop everything.

## Fallback
By 1 January, 18:00: if translation is unreliable, show the same-language chat, with translation as text only.

## Commit
`feat: live translated chat with a verified helper`

## Phase report
Write `team/a/reports/phase-A3.md`, one page: what was built, files, checks with real output, what works, changes from the plan, sample data left, free quota used, hours. Then stop and wait for approval.

## Prompt status
Draft. It is made final when the phase it depends on is approved.

## Build prompt
```
You are a senior TypeScript engineer on Saathi. Read AGENTS.md, team/a/PROGRESS.md and team/a/phases/phase-A3-live.md, then only the docs that phase lists.

I am person A. Work only in the folders under "May change".

Goal: two phones talk through Saathi, each in her own language, and neither sees a phone number.

First reply with a short plan and the files you will change, and wait for my yes. Do one task at a time and run its check before the next. Use PROVIDERS=fake unless a check says real. If the same error survives two attempts, stop and tell me what you tried.

At the end: run npm run check and the phase check, update team/a/PROGRESS.md, commit, write the phase report with the real output, list what is not done, and stop. Do not start the next phase.
```

## Review prompt
```
You did not write this code. Review phase A3 of Saathi against team/a/phases/phase-A3-live.md, AGENTS.md, docs/API.md and docs/SECURITY.md. Run npm run check and the phase check yourself. Look for: decisions or sums taken from the AI, routes that trust an ID sent by the browser, state kept in server memory, the secret key outside src/server/db.ts, text outside src/text, faked or unlabeled results, skipped tests, and work outside the folders. List findings by severity with file and line. Do not fix anything.
```
