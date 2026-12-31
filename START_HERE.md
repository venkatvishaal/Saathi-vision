# Start here

Saathi is built by three people in one repo. Each person has their own zip. All three zips hold the same shared files, plus one folder that is yours: `team/a`, `team/b` or `team/c`.

## First, in this order
1. **A** creates a private GitHub repo, unzips `saathi-A-lead.zip` into it, runs `npm install` and `npm run check`, pushes to `main`, and invites B and C.
2. **B and C** clone the repo, then unzip their own zip on top. `git status` must show only `team/b` or `team/c` as new. If it shows other changes, stop and ask A.
3. Everyone makes a branch: `a-core`, `b-rules`, `c-stories`.
4. Open `team/<your letter>/START_HERE.md`.

Files that start with a dot are hidden on some computers. Check that `.env.example` and `.gitignore` arrived.

## What already works
The starter project builds and its tests pass. The database schema was tested on Postgres 16, including 20 helpers accepting at the same moment. Everything else is still to be built.

## Rules files for your coding agent
| Tool | Reads |
|---|---|
| Claude Code | `CLAUDE.md` |
| Codex, Cursor, Windsurf, Antigravity | `AGENTS.md` |
| Anything else | Paste `AGENTS.md` first |

This replaces the WhatsApp build kit. Do not mix the two.
