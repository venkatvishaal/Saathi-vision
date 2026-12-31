# System design

```mermaid
flowchart TB
  F[Founder's browser] --> N[Next.js on Vercel]
  H[Helper's browser] --> N
  N --> P[(Postgres)]
  N --> S[Voice storage]
  N --> AI[Gemini, then Groq]
  N --> SP[Sarvam speech and translation]
  P --> R[Realtime private channel]
  R --> F
  R --> H
  C[Cron, every 20 seconds and every minute] --> P
```

## The main moment
```mermaid
sequenceDiagram
  participant M as Meena
  participant N as App server
  participant P as Postgres
  participant H as Helper
  M->>N: Voice note, with its own ID
  N->>N: Speech to text, AI fills the form
  N->>P: Numbers, sums and cause saved
  P-->>M: You lose Rs 5 on each jar
  M->>N: I want to talk to someone, yes
  N->>P: Consent, request, three offers
  P-->>H: New request
  H->>N: Accept
  N->>P: accept_offer, first one wins
  P-->>M: She has joined
  M->>N: Tamil voice note
  N->>P: One message in each feed, translated if needed
  P-->>H: New message
```

## Choices that let it grow
| Choice | Why | Where |
|---|---|---|
| Servers keep no memory | More servers can be added at any time | rule 5 in `AGENTS.md` |
| One feed per person | Reading is one indexed lookup, whoever is talking | `messages_feed_idx` |
| `accept_offer` in one transaction | Two helpers can never take one founder | core migration |
| Background jobs skip locked rows | Several workers can run the same job | `expire_requests`, `ask_due_followups` |
| Limits and daily stops in the database | They hold with many servers | `allow_action`, `spend` |
| Provider files with one shape | Change a provider or plan in one place | `src/server/providers` |
| Migrations in git | The database can be rebuilt anywhere | `supabase/migrations` |

The tables with a due time (`requests`, `followups`) are the job queue. A separate queue service adds nothing at this size.

## When something fails
| Fails | What she sees |
|---|---|
| Gemini, or its daily stop is reached | Groq answers. If both fail, the same question with buttons |
| Sarvam speech to text | "Please type it", with the keyboard open |
| Sarvam voice | The phone's own voice if it has one, else text |
| Translation | Gemini translates. If that fails, the original note marked "not translated" |
| Realtime | The page asks for news every 4 seconds |
| No helper in 3 minutes | "Nobody is free right now", with another story |
| Weak network | The note stays on the phone with "Send again" |

## Free now, and how it grows
Estimates for one founder session: 14 AI calls, 15 voice notes, 60 requests.

| Size | Change | Code change |
|---|---|---|
| Up to 100 people | Nothing. About 35 AI sessions a day, and about 6 full voice sessions on the free Sarvam credit | None |
| 1,000 to 10,000 | Paid Supabase, Vercel, Gemini and Sarvam. Raise the three daily stops in settings | Phone login and push notifications |
| 100,000 and more | Read replicas, messages split by month, our own speech server for common languages | One provider file and one migration |

The first limit is AI and speech quota, then people. If a helper takes 5 founders a week, 1,000 founders a week need about 200 active helpers. Stories reduce that.

Built now: everything up to 100 people. The other two rows are a plan. Say so to judges.
