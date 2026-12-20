# Larpversity

A Duolingo-style app for learning computer science, from your first "what is a variable?" to the pointer and memory questions quant firms ask in interviews.

Runs on the web, iOS and Android from one TypeScript codebase.

## Features

- 9 tracks and 120 questions, from "Engineer Speak" jargon to systems and memory, OS, networking, databases and system design
- Questions from beginner to master: multiple choice, true/false, fill in the blank and "what does this code print"
- **Learn:** a scrollable skill tree of 15 nodes and 31 lessons, with branches, locked nodes, a Continue button and a bonus for each finished lesson
- **Practice:** drill any track in any order, plus a mixed interview mode and a review-your-mistakes mode
- Onboarding that asks your level and opens the tree from there, and an Edit profile screen to change it later
- XP, daily streaks, rank titles from Intern to Distinguished Engineer, and per-track progress
- Try it as a guest, no email needed

## How it's built

- **Answers never reach the browser.** The questions API only exposes prompts and choices. A Postgres function (`record_attempt`) grades each answer, reveals the explanation, and awards XP inside one locked transaction, so XP can't be faked or double-counted.
- **One request per screen.** Practice lessons come from `next_lesson` / `review_lesson`, and the practice and profile screens from `my_stats`, instead of downloading tables to the client.
- **The tree ships with the app.** `content/path.json` is bundled, so the tree draws instantly with no request. The database keeps its own copy of each lesson's question list (`path_lessons`, hidden from the API) so `complete_lesson` can check that every question was answered before paying the bonus.
- **Free-tier friendly.** The web app is a static export on GitHub Pages, every lesson page is pre-rendered so links and refreshes work, and a scheduled workflow keeps the free Supabase project from pausing.

## Tech stack

- [Expo](https://expo.dev) and React Native with Expo Router (web, iOS, Android)
- [Supabase](https://supabase.com) for auth and Postgres
- Jest and React Native Testing Library
- GitHub Actions for lint, type checks, tests and a web build on every push

## Getting started

You need Node.js 22 or newer.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a free project at [supabase.com](https://supabase.com). In the SQL Editor, run each file in `supabase/migrations/` in order, then run `supabase/seed.sql` to load the question bank. Under Authentication > Sign In / Providers, turn on **Allow anonymous sign-ins** for guest mode.

3. Copy `.env.example` to `.env.local` and fill in your project URL and publishable key from Project Settings > API Keys.

4. Start the app:

   ```bash
   npm run web      # open in the browser
   npm start        # scan the QR code with Expo Go on your phone
   ```

## Database

All tables use Postgres row level security. Learners can read and edit only their own profile and answer history, and the question bank is readable by everyone. XP and streak columns cannot be written from the client.

| Table | Purpose |
| --- | --- |
| `profiles` | One row per user: display name, skill level, XP, streak |
| `tracks` | Subject areas such as Systems and Memory |
| `questions` | The question bank, tagged by track, difficulty, format and interview style |
| `attempts` | Every answer a learner submits |
| `path_lessons` | Which questions make up each tree lesson (server only) |
| `lesson_completions` | Which tree lessons each learner has finished |

## Deploying changes

- Pushing to `main` builds the web app and publishes it to GitHub Pages. The build reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the repository's Actions variables.
- When a change includes a new migration, run it in Supabase right before pushing, then run `supabase/seed.sql`. The app and database must match.
- The keep-alive workflow runs every 3 days. GitHub disables scheduled workflows after 60 days without commits, so re-enable it from the Actions tab if that happens.

## Question bank

Questions live in `content/questions/`, one JSON file per track. Every question has a difficulty (beginner, intermediate, advanced, master), a format (multiple choice, true/false, fill in the blank, code output), an explanation, and an optional interview style (big tech, quant, startup).

To add or edit questions:

1. Edit the JSON files. `npm test` checks that every question is well formed.
2. Run `npm run seed` to regenerate `supabase/seed.sql`.
3. Run `supabase/seed.sql` in the Supabase SQL Editor. It is safe to run again, because existing questions are updated in place.

The learning tree lives in `content/path.json`: each node has an icon, a row and column, the nodes it requires, and lessons listed as question ids. Every question is used exactly once, and `npm test` checks this. Run `npm run seed` after editing it too.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run web` | Start the app in a browser |
| `npm start` | Start the dev server for Expo Go |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler |
| `npm test` | Run the tests |
| `npm run build:web` | Export a static web build to `dist/` |
| `npm run seed` | Regenerate `supabase/seed.sql` and the bundled tree from `content/` |
