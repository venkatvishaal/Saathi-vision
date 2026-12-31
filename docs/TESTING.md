# Tests

| Test | Input | Expected | Owner |
|---|---|---|---|
| Normal | "I need a loan", then 90, 70, 9, 2,400, 150 | `BELOW_COST`, loss Rs 5, suggested price 120, asks before connecting | A |
| Bad input | A silent recording, then "abc" as a price | "I could not hear that", then the price question again. Nothing saved | A |
| Failed service | Gemini returns 429 | Groq answers. Both down: the same question with buttons | A |
| Sums | Worked example in `docs/API.md` | Exact figures | B |
| Story order | Same field, other field, lesson, none | Order in `docs/API.md` | C |
| Database | `supabase/tests/run.sh` | 18 passes | A |

**Browser test** `tests/e2e/judge-path.spec.ts`: two browser contexts, one founder in Tamil and one helper in English, `PROVIDERS=fake`, from the first tap to a day 5 "it worked".

**Load test** `tests/load/run.ts` (B): 50 founders at once, `PROVIDERS=fake`, against a preview deployment. Create the test people first with the server key, because anonymous sign-in is limited per network address. Report the middle and the slowest 5 percent. Delete the test people after.

**Phones:** one Android with Chrome and one iPhone with Safari if someone has it. Microphone, sound, live chat both ways, and what happens when the screen locks.
