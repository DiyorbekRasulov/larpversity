# Larpversity

**Practice sounding like an engineer in front of people who will notice.**

[Play it here](https://diyorbekrasulov.github.io/larpversity/). No account needed.

![The landing page: a name badge that says "I am definitely an engineer" next to a question from a standup](docs/landing.png)

You sit in on a standup, a code review, a 3 a.m. outage or a quant phone screen. Someone asks you something, you pick what to say, and the room reacts. Good answers keep your cover, "I don't know, here's how I'd find out" works as well as knowing, and bluffing gets you asked to drop off the call. When you want to stop bluffing, there is a full path of lessons behind it.

| A meeting going badly | The learning path |
| --- | --- |
| <img src="docs/meeting.png" width="300" alt="A meeting where suggesting a rewrite from scratch cost you some cover"> | <img src="docs/learn.png" width="300" alt="The Larp of the day note above the learning tree"> |

One TypeScript codebase for the web, iOS and Android.

## What's in it

- **Meetings:** six scenes with five moments each, open to anyone with the link
- **Learn:** a tree of 26 topics and 53 lessons. Each lesson teaches its cards first, then tests them
- **Library:** 167 cards with a definition, an example and a line to say out loud
- **Practice:** 208 questions in seven formats across 17 tracks, a daily and a weekly set
- **Spaced review:** every question you answer comes back after 3, 7, 16, 35, then 90 days, and the ones you miss come back tomorrow
- **Accounts:** start as a guest and save your progress to a real account later without losing XP or streaks

## How it's built

- **Meetings run entirely in the browser.** They are JSON files bundled with the app, so a shared link opens without a login or a request to the database. They don't pay XP, because XP only comes from answers the server has checked.
- **Answers never reach the browser.** The questions API only exposes prompts and choices. A Postgres function (`record_attempt`) grades each answer, reveals the explanation, and awards XP inside one locked transaction, so XP can't be faked or double-counted.
- **One request per screen.** Practice lessons come from `next_lesson` / `review_lesson`, and the practice and profile screens from `my_stats`, instead of downloading tables to the client.
- **Spaced review lives in the database.** `record_attempt` moves each question along its schedule in the same transaction that grades it. Answering early doesn't count, so replaying a lesson can't push a question months away.
- **Matching and ordering are graded like everything else.** The arrangement is sent as one string (`a | b | c`) and compared on the server, so answers stay hidden. The seed stores the options in a scrambled order that is checked not to give the answer away, and older app versions that can't show the new formats never receive them.
- **Daily and weekly sets need no backend.** The app picks them from bundled question pools by date with a stable hash, so everyone gets the same set and new questions don't reshuffle today's.
- **Cards cost nothing to serve.** Concept cards are bundled with the app (about 30 KB gzipped), so lessons, the library and Larp of the day need no extra requests or tables.
- **The tree ships with the app.** `content/path.json` is bundled, so the tree draws instantly with no request. The database keeps its own copy of each lesson's question list (`path_lessons`, hidden from the API) so `complete_lesson` can check that every question was answered before paying the bonus.
- **Free-tier friendly.** The web app is a static export on GitHub Pages, every lesson page is pre-rendered so links and refreshes work, and a scheduled workflow keeps the free Supabase project from pausing.

## Tech stack

- [Expo](https://expo.dev) and React Native with Expo Router (web, iOS, Android)
- [Supabase](https://supabase.com) for auth and Postgres
- Jest and React Native Testing Library
- Playwright for one full session in a real browser (`npm run test:browser`), against a stand-in for Supabase
- GitHub Actions for lint, type checks, tests, the browser test and the SQL tests on every pull request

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
| `reviews` | Where each question is on a learner's review schedule |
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

The learning tree lives in `content/path.json`: each node has a mark (a few characters of code shown inside it), a row and column, the nodes it requires, and lessons listed as question ids. Every question is used exactly once, and `npm test` checks this. Don't change the prerequisites or lesson count of a node that has shipped, because learners' progress is stored per lesson; add new nodes instead. Run `npm run seed` after editing it too.

Meetings live in `content/meetings/`, one JSON file each, and are listed in `src/lib/meetings.ts`. Every moment has a speaker, a line, a note and three replies, exactly one of them graded `solid` or `honest`. `npm test` checks that, and also that the right reply isn't always the longest one.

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

## Fonts

Shantell Sans, Atkinson Hyperlegible Next and Spline Sans Mono, cut down to the characters the app uses. All three are under the SIL Open Font License, included in `assets/fonts/OFL.txt`.
