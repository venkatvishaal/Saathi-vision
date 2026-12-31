# Accuracy test

Question: does Saathi send people to the right kind of help?

- Cases: `eval/cases.csv`, 50 problems in English and Tamil, written by us, so **synthetic**. Say so whenever the score is shown.
- Cases 36 to 50 are held back. Do not read them while tuning the prompt.
- `expected_kind` is the kind of help asked for. `none` means it should not route, for example a greeting or a trick.
- Run: `npx tsx eval/run.ts tune` and `npx tsx eval/run.ts held`. It calls the real understanding function with `PROVIDERS=real` with 7 seconds between calls, saves `eval/results.json`, and prints accuracy for each set and a list of misses.
- Quota: 50 cases is 10 percent of the reported 500 free requests a day.
- Pass bar: 85 percent on the held set. Publish the real figure, even if it is lower, with the misses.

| Prompt version | Date | Tune (35) | Held (15) | Notes |
|---|---|---|---|---|
