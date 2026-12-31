# Person A: lead (you)

Share: 60 percent. 30 planned hours, plus 6 spare. Branch: `a-core`.

| Phase | What | When | Hours |
|---|---|---|---|
| A0 | setup and risk test | 29 Dec, evening | 3 |
| A1 | talking to Saathi | 30 Dec | 6 |
| A2 | finding the real cause | 30 to 31 Dec | 5 |
| A3 | live connection | 31 Dec to 1 Jan | 8 |
| A4 | day 5, failures and safety | 1 to 2 Jan | 4 |
| A5 | record and submit | 2 to 3 Jan | 4 |
| | **Total** | | **30** |

You merge B and C into `main` every evening at 21:00, and you hold the keys. Never send keys in chat.

If you fall 4 hours behind, give B the "accept and match" tests from A3, and give C the helper screen. Your share is about 7 hours a day.

## How to run a phase
1. Open the phase file in `team/a/phases` and do its human tasks.
2. Start a new agent session on your branch and paste the build prompt.
3. Read its plan, then say yes.
4. When it stops, paste the review prompt into a new session.
5. Send the report to A. A brings it to the chat where this kit was made, and gets the checked, final prompt for the next phase.

Only the prompt for phase A0 is final. Later ones are drafts, because real code will change some names.
