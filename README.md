# Larpversity

A Duolingo-style app for learning computer science, from your first "what is a variable?" to the pointer and memory questions quant firms ask in interviews.

Runs on the web, iOS and Android from one TypeScript codebase.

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

2. Create a free project at [supabase.com](https://supabase.com). In the SQL Editor, run each file in `supabase/migrations/` in order, then run `supabase/seed.sql` to load the question bank.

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

## Question bank

Questions live in `content/questions/`, one JSON file per track. Every question has a difficulty (beginner, intermediate, advanced, master), a format (multiple choice, true/false, fill in the blank, code output, flashcard), an explanation, and an optional interview style (big tech, quant, startup).

To add or edit questions:

1. Edit the JSON files. `npm test` checks that every question is well formed.
2. Run `npm run seed` to regenerate `supabase/seed.sql`.
3. Run `supabase/seed.sql` in the Supabase SQL Editor. It is safe to run again, because existing questions are updated in place.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run web` | Start the app in a browser |
| `npm start` | Start the dev server for Expo Go |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler |
| `npm test` | Run the tests |
| `npm run build:web` | Export a static web build to `dist/` |
| `npm run seed` | Regenerate `supabase/seed.sql` from `content/questions/` |
