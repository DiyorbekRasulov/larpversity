# Larpversity

A Duolingo-style app for learning computer science, from your first "what is a variable?" to the pointer and memory questions quant firms ask in interviews.

Runs on the web, iOS and Android from one TypeScript codebase.

## Features

- 17 tracks and 208 questions, from "Engineer Speak" jargon to memory, OS, networking, databases, system design, Linux, Git, full-stack web, frameworks, distributed systems, cloud and DevOps, security and quant trading
- **Teach, then test:** 167 concept cards, each with a plain-English definition, an example and a "say it like this" line. Every lesson opens with its cards, and a wrong answer shows the card again
- **Larp of the day:** one phrase a day to drop in conversation, the same for everyone
- **Library:** every card, searchable and filterable by track
- Questions from beginner to master in seven formats: multiple choice, true/false, fill in the blank, "what does this code print", pick the best answer, matching, and put in order
- **Learn:** a scrollable skill tree of 26 nodes and 53 lessons, with branches, locked nodes, a Continue button and a bonus for each finished lesson
- **Practice:** a daily challenge (5 questions, easy to hard) and a weekly interview set (10 questions, new every Monday), plus any track in any order, a mixed interview mode and review-your-mistakes
- Onboarding that asks your level and opens the tree from there, and an Edit profile screen to change it later
- XP, daily streaks, rank titles from Intern to Distinguished Engineer, and per-track progress
- Try it as a guest, no email needed, then **Save my progress** to turn the guest into a real account without losing XP, streak or lessons

## How it's built

- **Answers never reach the browser.** The questions API only exposes prompts and choices. A Postgres function (`record_attempt`) grades each answer, reveals the explanation, and awards XP inside one locked transaction, so XP can't be faked or double-counted.
- **One request per screen.** Practice lessons come from `next_lesson` / `review_lesson`, and the practice and profile screens from `my_stats`, instead of downloading tables to the client.
- **Matching and ordering are graded like everything else.** The arrangement is sent as one string (`a | b | c`) and compared on the server, so answers stay hidden. The seed stores the options in a scrambled order that is checked not to give the answer away, and older app versions that can't show the new formats never receive them.
- **Daily and weekly sets need no backend.** The app picks them from bundled question pools by date with a stable hash, so everyone gets the same set and new questions don't reshuffle today's.
- **Cards cost nothing to serve.** Concept cards are bundled with the app (about 30 KB gzipped), so lessons, the library and Larp of the day need no extra requests or tables.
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

   For **Save my progress** (guest to real account), open Authentication > URL Configuration. Set **Site URL** to your deployed address (for example `https://<you>.github.io/larpversity/`) and add `https://<you>.github.io/larpversity/**` and `http://localhost:8081/**` to **Redirect URLs**. Supabase's built-in email sender only delivers to your own team's addresses and a few emails an hour, so for real users add a free SMTP provider (such as Resend) under Authentication > Emails > SMTP Settings. In the **Change email address** template, replace the "from {{ .Email }}" wording, since guests have no old email. Leave **Secure password change** off.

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
- When a change includes a new migration or new content, run the migration and then `supabase/seed.sql` in Supabase before pushing. The app and database must match.
- The keep-alive workflow runs every 3 days. GitHub disables scheduled workflows after 60 days without commits, so re-enable it from the Actions tab if that happens.

## Question bank

Questions live in `content/questions/`, one JSON file per track. Matching questions list `pairs` and ordering questions list `items`, both in the correct order; the seed script builds their choices and answer. Every question has a difficulty (beginner, intermediate, advanced, master), a format (multiple choice, true/false, fill in the blank, code output), an explanation, and an optional interview style (big tech, quant, startup).

To add or edit questions:

1. Edit the JSON files. `npm test` checks that every question is well formed.
2. Run `npm run seed` to regenerate `supabase/seed.sql`.
3. Run `supabase/seed.sql` in the Supabase SQL Editor. It is safe to run again, because existing questions are updated in place.

Concept cards live in `content/concepts/`, one file per track. Every question names the card that teaches it (`"concept": "idempotent"`), and `npm run seed` refuses to run if a question points to a missing card or a card is missing its term, definition, example or "say it" line. Set `"daily": false` on a card that is too basic for Larp of the day.

The learning tree lives in `content/path.json`: each node has an icon, a row and column, the nodes it requires, and lessons listed as question ids. Every question is used exactly once, and `npm test` checks this. Don't change the prerequisites or lesson count of a node that has shipped, because learners' progress is stored per lesson; add new nodes instead. Run `npm run seed` after editing it too.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run web` | Start the app in a browser |
| `npm start` | Start the dev server for Expo Go |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler |
| `npm test` | Run the tests |
| `npm run build:web` | Export a static web build to `dist/` |
| `npm run seed` | Regenerate `supabase/seed.sql`, the bundled tree and the concept cards from `content/` |
