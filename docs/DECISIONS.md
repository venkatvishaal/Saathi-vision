# Decisions

| Date | Decision | Why |
|---|---|---|
| 29 Dec | Web app in place of WhatsApp | A link judges can open, no 5-phone limit, no 24-hour window. We lose an app she already knows |
| 29 Dec | Next.js and Supabase in place of FastAPI and SQLite | Always online, live updates and access rules without building them |
| 29 Dec | Servers write, browsers only read | Fewer rules to get wrong |
| 29 Dec | Tables with a due time act as the job queue | Tested with 4 workers, and one less service |
| 29 Dec | Money in whole paise | No rounding errors |
| 29 Dec | No vector search for stories | Labels are enough under 1,000 stories, and easy to test |
| 29 Dec | Tamil and English, money and advice only | Five days |
