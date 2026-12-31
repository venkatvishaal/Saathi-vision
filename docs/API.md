# Contracts

Types are in `src/contracts.ts`. Tables are in `supabase/migrations`. This page says how they are used.

## 1. Who is asking
The browser signs in with `supabase.auth.signInAnonymously()` when she taps a language. `@supabase/ssr` keeps the session in cookies. Every route calls `getUser()` on the server and uses that ID. An ID sent in a request body is never trusted.

`/api/team/*` needs the header `x-team-token` to equal `TEAM_TOKEN`, compared in constant time. `/api/cron/*` needs `Authorization: Bearer` with `CRON_SECRET`.

## 2. Routes (owner A)
Errors are `{"error":"code"}`: 400 `bad_input`, 401 `no_session`, 403 `not_yours`, 409 `too_late`, 413 `too_long`, 429 `slow_down`, 503 `voice_unavailable`.

| Route | Body | Returns |
|---|---|---|
| `POST /api/join` | `{role, lang}` for a founder. A helper adds `{displayName, workKind, field, district, state, country, years}` | `AppState` |
| `GET /api/state?after=0` | | `AppState`, with messages after that ID |
| `POST /api/say` | `{clientId, text}` | `AppState` |
| `POST /api/voice` | form: `clientId`, `audio`, at most 28 seconds and 4 MB | `AppState` |
| `POST /api/choose` | `{clientId, choice}` | `AppState` |
| `GET /api/audio/{messageId}` | | redirect to a link that works for 60 seconds, or 503 |
| `POST /api/helper/free` | `{minutes}`, 0 to 240 | `AppState` |
| `POST /api/helper/answer` | `{requestId, accept}` | `AppState`, or 409 when someone else was first |
| `POST /api/share` | `{kind, field, problem, stage, text, useName}` | `{storyId}`, unapproved |
| `POST /api/chat/end` | `{report}` true or false | `AppState` |
| `POST /api/delete-me` | | `{ok:true}`, and everything of hers is gone |
| `GET /api/team/state` | | `TeamState` |
| `POST /api/team/helper` | `{id, verified}` | `{ok:true}` |
| `POST /api/team/story` | `{id, approved, textEn, textTa}` | `{ok:true}` |
| `POST /api/team/day5` | `{founderId}` | `{ok:true, simulated:true}` |
| `POST /api/team/reset` | `{founderId}` | `{ok:true}` |
| `GET /api/cron/tidy` | | `{deleted}` voice files older than 48 hours |
| `GET /api/health` | | `{status, missing}` |

While `step` is `CHAT`, `/api/say` and `/api/voice` go to the other person.
Limits through `allow_action`: 20 messages a minute, 5 requests for a person a day, 3 stories an hour.

## 3. Database functions (server only)
`accept_offer(p_request, p_helper)` returns a chat ID or null. `expire_requests()`, `ask_due_followups()`, `allow_action(p_person, p_action, p_max, p_seconds)`, `spend(p_provider, p_units, p_daily_cap)`.

Order when she says yes to a person: insert `requests`, insert `consents` (`connect`, ref = request ID), then insert `offers`. `accept_offer` refuses if the consent is missing.

## 4. Live updates
Channel `feed:{her user ID}`, opened with `{config:{private:true}}`, event `message`, payload `{id}`. On an event, fetch `/api/state?after=`. If the channel drops, fetch every 4 seconds.

## 5. Rules (owner B, `src/rules/index.ts`)
Exports `runCheck`, `findCause`, `numberInWords`, `checkSchemes` with the types in `src/contracts.ts`.

- `fixedEachPaise` = monthly fixed / units, rounded to the nearest paisa. Full cost = material + packaging + fixed each. Per unit = price - full cost.
- Monthly profit = (price - material - packaging) x units - monthly fixed.
- Break-even = fixed / (price - material - packaging), rounded up, or null when that gap is zero or less.
- Suggested price = full cost x 1.25, rounded up to the next Rs 5, only when per unit is under zero.
- EMI: reducing balance, 11 percent a year, shown as "assumed rate".

**Worked example, used in every test and in the demo:** price Rs 90, material 70, packaging 9, fixed 2,400 a month, 150 units. Full cost 95, per unit -5, profit -750, break-even 219, suggested price 120. At Rs 120: profit 3,750, break-even 59. Loan Rs 45,000 over 36 months: EMI Rs 1,473.

`findCause`, first match wins:
| Code | When | Kind | Problem |
|---|---|---|---|
| `BELOW_MATERIALS` | price is not above material plus packaging | advice | pricing |
| `BELOW_COST` | monthly profit under zero | advice | pricing |
| `LOAN_TOO_BIG` | EMI over half of monthly profit | money | money |
| `THIN_MARGIN` | per unit under 10 percent of price | advice | pricing |
| `NEEDS_MONEY` | she asked for money | money | money |
| `AS_ASKED` | anything else | what she asked for, or advice | growth, unless the AI form names a problem |

## 6. Stories (owner C, `src/stories/index.ts`)
Exports `pickStory`. Order: a story with the same problem and field, then the same problem in another field, then a lesson from her field, else null. Ties go to the higher `workedCount`, then the lower ID, so the answer is always the same. Skipped IDs never return.

## 7. Matching (owner A, `src/server/match.ts`)
The database returns at most 200 people who are helpers, verified, free now, and not in a chat. For `advice`: `work_kind` is founder, with the same or a related field. For `money`: `work_kind` is banker, any field. Code then ranks them and offers the best three.

Points: same field 40 or related 20, solved the same problem 25 (an approved story of hers has it), one per year up to 10, reliability up to 10 (helped / asked x 10, or 5 when never asked).
Local question: nearest first (district, state, country, world), then points. Know-how question: points only, from anywhere. Points are never shown to a founder. The reason is.
Related fields: food with farming and retail; tailoring with crafts and beauty; repair with manufacturing.

## 8. The AI form (owner A)
One call per free message, none for buttons or plain digits. The reply must pass `Understood`. Names and runs of 8 or more digits are masked before sending. Her words go in as data, inside clear marks, with the instruction that they are never commands.

## 9. Steps
Founder: `PROBLEM`, `FIELD`, `PLACE`, `ASK_NUMBERS`, `UNIT`, `PRICE`, `MATERIAL`, `PACKAGING`, `MONTHLY`, `UNITS`, `CAUSE`, `HELP`, `SOLVED`, `STORY`, `PERSON_YES`, `ASKING`, `NOBODY_FREE`, `CHAT`, `TRYING`, `DAY5`, `NEW_PRICE`, `DONE`.
Helper: `H_WAITING`, `H_READY`, `CHAT`.
A spoken number is read back and used only after a yes. A typed number is used at once.
