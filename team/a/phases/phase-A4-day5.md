# Phase A4: day 5, failures and safety

Goal: the loop closes on day 5, and the demo survives a failed service.
Raises: Originality, and it removes demo risk
When: 1 to 2 Jan
Time box: 4 hours. If it overruns, cut: the "send again" screen polish
Depends on: A3 and C1

## Human tasks first
- None.

## Read
`docs/SECURITY.md`, `docs/TESTING.md`, `docs/ARCHITECTURE.md`

## May change
`src/server`, `src/app` (not `loan` or `team`), `src/text`, `tests`, `vercel.json`

Everything else is off limits, above all `src/contracts.ts` and applied migrations.

## Tasks
1. Steps `TRYING`, `DAY5`, `NEW_PRICE`, `DONE`. A follow-up is made when she says she will try something. On "it worked": add one to the story, ask the new price, show the new sum. On "no": another story or person.
   Check: counts change once, even if she taps twice
2. Team routes from `docs/API.md` section 2, for C's page. `day5` sets `simulated` and calls `ask_due_followups()`.
   Check: a wrong token gives 401
3. `delete-me` and the daily `cron/tidy`.
   Check: her rows and voice files are gone
4. Every row of "When something fails" in `docs/ARCHITECTURE.md`.
   Check: one test for each row
5. `tests/e2e/judge-path.spec.ts` with two browser contexts.
   Check: passes twice in a row
6. Go through `docs/SECURITY.md` and put proof for each row in the report.
   Check: every row has a test name or an output

## Phase check
- `npm run check` and `npm run e2e` pass.
- The three first tests in `docs/TESTING.md` pass on the live link.

## Stop and ask if
- A security row cannot be met.

## Fallback
Keep the day 5 button and leave the timer for the finale.

## Commit
`feat: day 5 check, fallbacks and safety pass`

## Phase report
Write `team/a/reports/phase-A4.md`, one page: what was built, files, checks with real output, what works, changes from the plan, sample data left, free quota used, hours. Then stop and wait for approval.

## Prompt status
Draft. It is made final when the phase it depends on is approved.

## Build prompt
```
You are a senior TypeScript engineer on Saathi. Read AGENTS.md, team/a/PROGRESS.md and team/a/phases/phase-A4-day5.md, then only the docs that phase lists.

I am person A. Work only in the folders under "May change".

Goal: the loop closes on day 5, and the demo survives a failed service.

First reply with a short plan and the files you will change, and wait for my yes. Do one task at a time and run its check before the next. Use PROVIDERS=fake unless a check says real. If the same error survives two attempts, stop and tell me what you tried.

At the end: run npm run check and the phase check, update team/a/PROGRESS.md, commit, write the phase report with the real output, list what is not done, and stop. Do not start the next phase.
```

## Review prompt
```
You did not write this code. Review phase A4 of Saathi against team/a/phases/phase-A4-day5.md, AGENTS.md, docs/API.md and docs/SECURITY.md. Run npm run check and the phase check yourself. Look for: decisions or sums taken from the AI, routes that trust an ID sent by the browser, state kept in server memory, the secret key outside src/server/db.ts, text outside src/text, faked or unlabeled results, skipped tests, and work outside the folders. List findings by severity with file and line. Do not fix anything.
```
