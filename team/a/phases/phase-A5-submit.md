# Phase A5: record and submit

Goal: the video, PPT and link are submitted before 3 January, 14:00.
Raises: Demo quality, and it removes the risk of missing the deadline
When: 2 to 3 Jan
Time box: 4 hours. If it overruns, cut: nothing. Features are frozen from 2 January, 18:00
Depends on: A4, B3 and C2

## Human tasks first
- A real helper is present or on call, with recorded consent.
- You press submit yourself. An agent must not do it.

## Read
`docs/DEMO.md`, `docs/JUDGING.md`

## May change
`README.md`, `docs`, and bug fixes

Everything else is off limits, above all `src/contracts.ts` and applied migrations.

## Tasks
1. Merge everything into `main` and deploy with `PROVIDERS=real`.
   Check: `/api/health` is clean and the judge path works on the live link
2. Rehearse 3 times, then record on two phones. Keep the live chat in one shot.
   Check: the video follows `docs/DEMO.md` and shows the simulated label
3. Finish the README with B's figures and C's screenshots.
   Check: a friend can explain the project after 60 seconds
4. Go through the checklist in `docs/JUDGING.md` and submit.
   Check: screenshot of the confirmation saved

## Phase check
- Every box in the checklist is ticked.

## Stop and ask if
- The dashboard asks for something not on the list.

## Fallback
Submit the best rehearsal recording.

## Commit
`docs: final submission`

## Phase report
Write `team/a/reports/phase-A5.md`, one page: what was built, files, checks with real output, what works, changes from the plan, sample data left, free quota used, hours. Then stop and wait for approval.

## Prompt status
Draft. It is made final when the phase it depends on is approved.

## Build prompt
```
You are a senior TypeScript engineer on Saathi. Read AGENTS.md, team/a/PROGRESS.md and team/a/phases/phase-A5-submit.md, then only the docs that phase lists.

I am person A. Work only in the folders under "May change".

Goal: the video, PPT and link are submitted before 3 January, 14:00.

First reply with a short plan and the files you will change, and wait for my yes. Do one task at a time and run its check before the next. Use PROVIDERS=fake unless a check says real. If the same error survives two attempts, stop and tell me what you tried.

At the end: run npm run check and the phase check, update team/a/PROGRESS.md, commit, write the phase report with the real output, list what is not done, and stop. Do not start the next phase.
```

## Review prompt
```
You did not write this code. Review phase A5 of Saathi against team/a/phases/phase-A5-submit.md, AGENTS.md, docs/API.md and docs/SECURITY.md. Run npm run check and the phase check yourself. Look for: decisions or sums taken from the AI, routes that trust an ID sent by the browser, state kept in server memory, the secret key outside src/server/db.ts, text outside src/text, faked or unlabeled results, skipped tests, and work outside the folders. List findings by severity with file and line. Do not fix anything.
```
