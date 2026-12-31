# Safety and privacy

Worth protecting: voice, income, and the trust of two strangers we connect.

| Risk | Control | Where | How to verify |
|---|---|---|---|
| Reading someone else's data | Row rules on every table. Browser can only read | core migration | `supabase/tests/run.sh`, already passing |
| Writing around the rules | No write access for browsers | core migration | same test |
| Secret key reaches the browser | Used in one server-only file | `src/server/db.ts` | search `.next/static` for the key's first 12 characters: nothing |
| Listening to another chat | Private channel, checked by user ID. Turn off "Allow public access" in Realtime settings | core migration, dashboard | two browsers, wrong channel is refused |
| Connected without consent | `accept_offer` checks the consent row | core migration | same test |
| Fraud between strangers | The team verifies helpers by phone. Money helpers show proof of work. No fees. Warning at the start of each chat. Report ends the chat and removes the helper from matching | A and C | press Report, then look at matching |
| Contact details in chat | Runs of 8 or more digits are masked in text. A forwarded voice note cannot be masked, so the warning covers it | `src/server/chat.ts` | unit test |
| Tricking the AI | Its reply only fills a checked form. Code acts | `src/server/understand.ts` | case 34 in `eval/cases.csv` |
| Using up free quota | Daily stops, per person limits, no card on any account | `spend`, `allow_action` | same database test |
| Bad uploads | Audio types only, 4 MB, 28 seconds | `src/app/api/voice` | send a PDF: 400 |
| Fake team access | Long token, constant time check, never in a link | `src/app/api/team` | wrong token: 401 |
| Wrong scheme facts | Rules keep the page and quote from an official document | `src/rules/schemes.ts` | unit test |
| Secrets in git | `.gitignore`, and a search before each push | repo | `git grep -nE "sb_secret|AIza|gsk_"` finds only this file |

**Data kept:** voice files 48 hours. Text until she deletes it. "Delete everything" removes her account and all rows. No phone number is asked for.

**Outside parties:** Sarvam gets audio and text. Gemini or Groq gets masked text. Gemini's free tier may use what is sent, so say on the first screen that a computer helper is used.

**Anonymous sign-in:** if she clears her browser she loses her history. Phone login comes later.

**Not covered yet:** identity checks beyond a phone call, legal review, formal data protection paperwork.
