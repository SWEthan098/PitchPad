# PitchPad baseline (Phase 0)

What the restored app is, how to run it, and what was changed to get here. Verified December 29, 2026.

## Run it

```bash
cd hackathon2-1/pitchpad-v1
npm ci
cp .env.example .env.local     # fill in the four required values
cp .env.local .env             # the prisma CLI reads .env
npm run db:push                # or paste supabase/setup.sql into the Supabase SQL Editor
npm run db:seed                # test accounts for a LOCAL database only
npm run dev
```

Required: `DATABASE_URL`, `AUTH_SECRET`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`.
On Vercel, `DATABASE_URL` must be the pooled Supabase string (port 6543, `?pgbouncer=true`).

Never run `db:seed` against production. It resets two accounts to a password that is public in this repository.

## Why it was broken

Every AI feature called `claude-sonnet-4-20250514`, which Anthropic retired on June 15, 2026.
The practice and deck routes did not catch the error, so the browser got an empty 500.

## What changed

| Change | Where |
| --- | --- |
| Model names in one file, with environment overrides | `src/lib/ai.ts` |
| Text blocks read by type; readable errors; no invented 5/10 score | AI routes |
| 48 kbps recording and correct Safari file type | `src/lib/recording.ts` |
| One visibility rule for ideas and anonymous feedback | `src/lib/access.ts` |
| Auth library patched within its version range | `package-lock.json` |
| Unused image optimizer turned off | `next.config.mjs` |
| `db:seed` quoting fixed; `DATABASE_URL` documented | `package.json`, `.env.example` |

No page layout, color, font, animation or component was changed.

## How the current scores work

| Metric | Formula |
| --- | --- |
| WPM | transcript words / recorded seconds x 60 |
| Pacing (stored, not shown) | 95 between 130 and 160 WPM, minus 1.5 per WPM outside, floor 20 |
| Filler words | count of 12 listed words and phrases anywhere in the transcript |
| Clarity | 100 - 2 x abs(average sentence length - 18) - 3 x fillers, clamped to 20-100 |
| Keyword match (stored, not shown) | share of the idea's title, solution and market words that were spoken |
| Delivery score | 1-10, chosen by the language model from the transcript and the metrics above |

WPM and the delivery score are saved with each take, and `/practice/history` charts them for their owner only.
Databases created before this need the files in `supabase/updates`, run in order.

## What was and was not verified

Verified in Chrome with a local Postgres: sign-in, idea creation, recording, WPM, fillers, clarity, delivery score,
saved session, deck generation, PowerPoint export, chat, every page, access rules, the AI failure path, and the production build.

Not verified: real OpenAI and Anthropic responses (local stand-ins were used), a real microphone, Safari,
Prisma's own query engine (a driver adapter stood in), Supabase realtime alerts, and Microsoft/Google sign-in.

## Deadlines and leftovers

- Transcription uses `gpt-transcribe`, which has no word timestamps. Cadence scoring will need a service that has them.
- Next.js is on version 16. Keep it on the latest release of that line.
- Alerts, `/api/ai-assistant` and `/api/pitch-deck` read a second set of Supabase tables that the app never writes to.
- `/api/voice/analyze`, `lib/api.ts`, `Sidebar`, `FeedbackPanel` and `PitchDeckGenerator` are not used by any page.
- The review queue uses `tp-*` Tailwind classes that are not defined, so it renders unstyled.

## Classes

Anyone can create a class and becomes its instructor. Students join with a code after accepting what the instructor can see.

| Instructors see | Instructors never see |
| --- | --- |
| Name, email, whether the required practice is done | How many takes a student recorded beyond that |
| The one take a student submits, with scores and transcript | Any take the student did not submit |
| Ideas their students submit for review | Drafts, or ideas from other classes |

The rules live in `src/lib/classes.ts` and `src/lib/access.ts`. Every route must go through them.
Leaving a class deletes the student's submissions there; their own takes stay.

Site-wide reviewers can no longer be created by signing up. Set `role` to `REVIEWER` in the `User` table instead.

## AI budget

All AI spending stops when the site reaches `AI_BUDGET_USD` (default 5) in a calendar month, UTC.
Each person can also make 30 recordings, 10 decks and 40 assistant messages in 24 hours.
Costs are estimates from the prices in `src/lib/ai-budget.ts`. To see the month so far, run this in Supabase:

```sql
select sum("costUsd") from "AiUsage" where "createdAt" >= date_trunc('month', now() at time zone 'utc');
```

Prepaid credits with auto-recharge turned off, at both providers, are the hard limit behind this.
