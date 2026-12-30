# Intent

A dating app that rewards intention, not swiping. Built with Next.js 16 (App Router) and Supabase
(Postgres, Auth, Storage, Realtime). See [`../PRODUCT.md`](../PRODUCT.md) for the product brief.

## What's in the app

| Route | What it does |
|---|---|
| `/login` | Email + password sign-up / log-in, 18+ notice |
| `/onboarding` | Basics (name, DOB with 18+ check, gender, interested in, city, intent) |
| `/photos` | Up to 3 photos (Supabase Storage, 5 MB each) |
| `/personality` | Random, balanced 15-question scenario quiz from a 100-question bank; retake once every 7 days |
| `/prompts` | Up to 3 prompts, no character limit |
| `/` | Your profile, exactly as others see it, with a profile-strength checklist |
| `/browse` | Search answers + filters (age, city, intent; personality for Premium). Hides profiles inactive 14+ days |
| `/profile/[id]` | Full profile; like a photo/answer with a required note (5 likes a day); report / block |
| `/likes` | Who liked you, new matches, and conversations with "your turn" markers |
| `/chat/[matchId]` | Live chat (Realtime) with shared chat themes |
| `/premium` | Demo checkout (no real payments): "Why you might click" and the personality filter |
| `/settings` | Edit basics, delete account (removes all data and photos) |
| `/legal` | Terms, privacy and grievance contact |

## Setup

1. **Install:** `npm install`
2. **Environment:** create `.env.local` (never commit it):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable / anon key>
   ```
3. **Database:** run the SQL in Supabase → SQL Editor, in order:
   - Steps 1–10 (profiles, photos + `photos` storage bucket, prompt_answers, likes, matches,
     messages, blocks, reports, RLS policies, `liked_me`, `likes_sent_today`):
     **not yet in this repo.** Export them from the live project (see below) and save as
     `supabase/step-01-10-base.sql`.
   - `supabase/step-11-12.sql`: activity tracking, eLitmus verification, account deletion, quiz retake limit
   - `supabase/step-13-premium.sql`: subscriptions (demo payments)
   - `supabase/step-14-chat-theme.sql`: shared chat themes
   - `supabase/step-15-ember-theme.sql`: adds the Ember (black and red) chat theme
   - `supabase/step-16-verify-later.sql`: "Verify with eLitmus" button in Settings
   - `supabase/step-17-remove-elitmus-verification.sql`: removes eLitmus verification again
     (undoes the verification parts of step 11 and step 16; run it after deploying the app without it)
4. **Realtime:** `likes`, `messages` and `matches` must be in the `supabase_realtime` publication
   (step 14 adds `matches`).
5. **Run:** `npm run dev`, then open http://localhost:3000

### Exporting the base schema

With the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db dump --schema public > supabase/schema-full.sql
```

## Demo data

For testing only: the 13 demo accounts share one password (in the script), so anyone could log
in as them. The live project has none; don't seed it again in production.

```bash
node --env-file=.env.local scripts/seed-demo.mjs               # create demo profiles
node --env-file=.env.local scripts/seed-demo.mjs --personality # give them quiz answers
node --env-file=.env.local scripts/seed-demo.mjs --photos      # re-upload seed photos
node --env-file=.env.local scripts/seed-demo.mjs --delete      # remove them (do this before a real launch)
```

## Scripts

- `npm run dev`: development server
- `npm run build` / `npm start`: production build and server
- `npm run lint`: ESLint

## Deploying (Vercel)

Import the repo, set **Root Directory** to `elitmus`, add the two environment variables above,
and deploy. Then in Supabase → **Authentication**:

- **URL Configuration:** set **Site URL** to the deployed URL, and add both
  `https://<your-app>/auth/confirm` and `http://localhost:3000/auth/confirm` to **Redirect URLs**.
  The confirmation email links to `/auth/confirm`, which logs the user straight in.
- **Emails → Confirm signup (optional, recommended):** change the link to
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` so it works on any
  device (the default link only logs you in on the browser you signed up in).
- **Emails → SMTP Settings:** add a real provider (Resend, Brevo…). The built-in mailer only
  sends a few emails an hour.
