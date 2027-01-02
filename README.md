# Saathi-Vision

A web app that finds what is really hurting a small business, connects the founder live to someone who can help, and checks five days later whether it worked.

Built for GHCI 27, Problem Statement 1: Founder's Edge.

<!-- Phase A5: live link, video link, two screenshots -->

## The problem
A first-time founder often asks for a loan when her price is below her cost. Advice alone does not fix that. She needs the real cause, and a person who has been there.

## How it works
1. She opens a link and speaks, in Tamil or English. No password, no app store.
2. Code checks her numbers and finds the cause.
3. She hears short steps drawn from approved founder stories, then a story close to her problem.
4. If she needs more, she is connected live to a verified helper who solved that problem, from any country. Each speaks her own language.
5. On day 5 Saathi asks whether it worked.

The system design is in `docs/ARCHITECTURE.md`.

## Where generative AI is used
Gemini turns free speech into a small checked form, sorts a helper's experience into kinds of business and problems solved, and words short steps from approved founder stories. Sarvam handles speech and translation. Sums, causes, matches and scheme rules are plain code, so no figure is made up.

**Measured accuracy (2 January 2027):** the right kind of help on 14 of 15 held-back problems (93.3%), run once after the prompt was fixed. On the 35 problems used to tune the prompt it was 17 before and 35 after. We wrote all 50 ourselves, in English and Tamil, so they are synthetic and the set is small. Every case and miss is in `eval/`.

**Measured speed (2 January 2027):** 50 founders at once on a preview deployment with fake AI, from hello to the cause. All 50 finished, with 599 requests and none failed. The middle request took 438 ms, and the slowest 5 percent took 1,743 ms or more, which misses our 1,500 ms target. Answers were within it (95 percent of typed answers took 951 ms or less). Joining, with 49 people in the same moment, was not (2,165 ms). Real AI adds its own time on top.

## Run it
Needs Node 22. `npm install`, copy `.env.example` to `.env.local`, then `npm run dev`. With `PROVIDERS=fake` no AI keys are needed. Full steps are in `docs/DEPLOYMENT.md`.

## Limits
Two languages, two kinds of live helper, and free AI quotas that suit about 35 sessions a day. The day 5 step is simulated in the demo.

## AI tools
See `docs/AI_USAGE.md`.
