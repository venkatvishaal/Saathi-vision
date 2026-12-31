# Phase A2: finding the real cause

Goal: Meena asks for a loan and hears that she loses Rs 5 on every jar.
Raises: Real-world impact, Human-centered design
When: 30 to 31 Dec
Time box: 5 hours. If it overruns, cut: `UNIT` choices beyond jar, kilo and customer
Depends on: A1 and B1

## Human tasks first
- Merge B's `src/rules` first.

## Read
`docs/API.md` sections 5 and 9, `docs/DESIGN.md`

## May change
`src/server`, `src/app` (not `loan` or `team`), `src/text`, `tests`

Everything else is off limits, above all `src/contracts.ts` and applied migrations.

## Tasks
1. Steps `ASK_NUMBERS` to `UNITS`. Spoken numbers are read back with `numberInWords` and used after a yes. She may skip.
   Check: "no, ninety" replaces the value, and a negative is refused
2. Step `CAUSE`: `runCheck`, `findCause`, save to `checks`, show the sum, speak the fixed line, and offer the choice. Her choice always wins.
   Check: she can pick the bank person after a loss
3. Steps `HELP` and `SOLVED`: the fix with the new price and "if you keep selling {units}". Marketing, licences and product get the honest line from `docs/PRD.md`. For money, link the loan page from B.
   Check: typed runs for yes and no
4. Step `STORY`: fetch at most 50 approved stories for the problem or field, then call `pickStory` from C. Choices: try this, hear another, talk to someone.
   Check: skipped stories never come back
5. Use C's `AccountBook` for the sum.
   Check: matches `docs/DESIGN.md` at 360 px

## Phase check
- By voice on a phone with 90, 70, 9, 2,400 and 150: loss of 5 and a suggested price of 120.
- Search the code: no figure comes from an AI reply.

## Stop and ask if
- Spoken Tamil numbers are wrong more than 2 times in 10. Try `mode=codemix`, then show the number pad.

## Fallback
Use the number pad for the five questions and voice for the rest.

## Commit
`feat: real cause from her own numbers`

## Phase report
Write `team/a/reports/phase-A2.md`, one page: what was built, files, checks with real output, what works, changes from the plan, sample data left, free quota used, hours. Then stop and wait for approval.

## Prompt status
Draft. It is made final when the phase it depends on is approved.

## Build prompt
```
You are a senior TypeScript engineer on Saathi. Read AGENTS.md, team/a/PROGRESS.md and team/a/phases/phase-A2-cause.md, then only the docs that phase lists.

I am person A. Work only in the folders under "May change".

Goal: Meena asks for a loan and hears that she loses Rs 5 on every jar.

First reply with a short plan and the files you will change, and wait for my yes. Do one task at a time and run its check before the next. Use PROVIDERS=fake unless a check says real. If the same error survives two attempts, stop and tell me what you tried.

At the end: run npm run check and the phase check, update team/a/PROGRESS.md, commit, write the phase report with the real output, list what is not done, and stop. Do not start the next phase.
```

## Review prompt
```
You did not write this code. Review phase A2 of Saathi against team/a/phases/phase-A2-cause.md, AGENTS.md, docs/API.md and docs/SECURITY.md. Run npm run check and the phase check yourself. Look for: decisions or sums taken from the AI, routes that trust an ID sent by the browser, state kept in server memory, the secret key outside src/server/db.ts, text outside src/text, faked or unlabeled results, skipped tests, and work outside the folders. List findings by severity with file and line. Do not fix anything.
```
