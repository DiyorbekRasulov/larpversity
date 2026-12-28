// Stand-ins for the browser test: the built site served the way GitHub Pages
// does it, and just enough of Supabase to play one learner's session. The real
// SQL has its own test in supabase/tests.
const fs = require('fs');
const http = require('http');
const path = require('path');

const { loadContent, slugToUuid } = require('../scripts/content-utils');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const BASE = '/larpversity';
const TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};
const FAKE_SUPABASE = 'http://localhost:54321';
const GAPS = [1, 3, 7, 16, 35, 90];

function site(req, res) {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const page = url.startsWith(BASE) ? url.slice(BASE.length) || '/' : null;
  const file =
    page &&
    [page, `${page}.html`, path.join(page, 'index.html')]
      .map((p) => path.join(DIST, p))
      .find((p) => p.startsWith(DIST) && fs.existsSync(p) && fs.statSync(p).isFile());
  res.writeHead(file ? 200 : 404, {
    'Content-Type': TYPES[path.extname(file || '.html')] ?? 'application/octet-stream',
  });
  // GitHub Pages serves 404.html here, which the deploy copies from index.html.
  fs.createReadStream(file || path.join(DIST, 'index.html')).pipe(res);
}

const addDays = (date, days) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

function supabase() {
  const { tracks } = loadContent(ROOT);
  const nodes = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/path.json'), 'utf8')).nodes;
  const questions = tracks.flatMap((t) => t.questions.map((q) => ({ ...q, id: slugToUuid(q.id), track_id: t.id })));
  const user = { id: 'learner', aud: 'authenticated', role: 'authenticated', is_anonymous: true, user_metadata: {} };
  const profile = {
    display_name: null,
    skill_level: 'beginner',
    xp: 0,
    streak_days: 0,
    last_active_on: null,
    onboarded_at: null,
  };
  const completions = [];
  const reviews = new Map();

  const hideAnswer = ({ id, track_id, difficulty, kind, prompt, code = null, choices = null }) => ({
    id,
    track_id,
    difficulty,
    kind,
    prompt,
    code,
    choices,
  });
  const session = () => ({
    access_token: 'token',
    token_type: 'bearer',
    expires_in: 3600,
    refresh_token: 'refresh',
    user,
  });

  const routes = {
    '/auth/v1/signup': session,
    '/auth/v1/token': session,
    '/auth/v1/user': () => user,
    '/rest/v1/profiles': (body, req) => (req.method === 'PATCH' ? Object.assign(profile, body) : profile),
    '/rest/v1/lesson_completions': () => completions,
    '/rest/v1/questions': (body, req) => {
      const ids = new URL(req.url, 'http://x').searchParams.get('id');
      return questions.filter((q) => ids.includes(q.id)).map(hideAnswer);
    },
    '/rest/v1/rpc/record_attempt': ({ p_question_id: id, p_response: response, p_local_date: today }) => {
      const q = questions.find((x) => x.id === id);
      const right = response.trim().toLowerCase() === q.answer.toLowerCase();
      const before = reviews.get(id);
      if (!right) reviews.set(id, { step: 0, due: addDays(today, GAPS[0]) });
      else if (!before || before.due <= today) {
        const step = before ? Math.min(before.step + 1, 5) : 1;
        reviews.set(id, { step, due: addDays(today, GAPS[step]) });
      }
      if (right) profile.xp += 10;
      return [
        {
          is_correct: right,
          correct_answer: q.answer,
          explanation: q.explanation,
          xp_gained: right ? 10 : 0,
          new_xp: profile.xp,
          new_streak_days: 1,
          xp_today: profile.xp,
          review_in_days: (Date.parse(reviews.get(id).due) - Date.parse(today)) / 86_400_000,
        },
      ];
    },
    '/rest/v1/rpc/complete_lesson': ({ p_node: node_id, p_lesson: lesson_index }) => {
      if (!nodes.find((n) => n.id === node_id)?.lessons[lesson_index]) throw new Error('Unknown lesson');
      completions.push({ node_id, lesson_index });
      profile.xp += 20;
      return [{ xp_gained: 20, new_xp: profile.xp, xp_today: profile.xp, first_time: true }];
    },
    '/rest/v1/rpc/due_lesson': ({ p_local_date: today, p_limit }) =>
      questions
        .filter((q) => reviews.get(q.id)?.due <= today)
        .slice(0, p_limit)
        .map(hideAnswer),
    '/rest/v1/rpc/my_stats': ({ p_local_date: today }) => {
      const all = [...reviews.values()];
      return {
        xp_today: 0,
        review: {
          due: all.filter((r) => r.due <= today).length,
          next_due_on:
            all
              .map((r) => r.due)
              .filter((d) => d > today)
              .sort()[0] ?? null,
          steps: GAPS.map((_, step) => all.filter((r) => r.step === step).length),
        },
        tracks: tracks.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          sort_order: t.sortOrder,
          total: t.questions.length,
          mastered: 0,
          answered: 0,
          correct: 0,
        })),
      };
    },
  };

  return (req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': '*',
        'Content-Type': 'application/json',
      };
      if (req.method === 'OPTIONS') return res.writeHead(200, headers).end();
      const route = routes[req.url.split('?')[0]];
      try {
        if (!route) throw new Error(`No stand-in for ${req.url}`);
        res.writeHead(200, headers).end(JSON.stringify(route(raw ? JSON.parse(raw) : {}, req)));
      } catch (e) {
        res.writeHead(400, headers).end(JSON.stringify({ message: e.message }));
      }
    });
  };
}

// The right answer to a question, found by its prompt.
function answerKey() {
  const byPrompt = new Map(loadContent(ROOT).tracks.flatMap((t) => t.questions.map((q) => [q.prompt, q])));
  return (prompt) => byPrompt.get(prompt);
}

function start() {
  // A build made with .env.local would talk to the real database.
  const scripts = path.join(DIST, '_expo/static/js/web');
  const safe =
    fs.existsSync(scripts) &&
    fs.readdirSync(scripts).some((f) => fs.readFileSync(path.join(scripts, f), 'utf8').includes(FAKE_SUPABASE));
  if (!safe) {
    throw new Error(`Build first: EXPO_PUBLIC_SUPABASE_URL=${FAKE_SUPABASE} npm run build:web -- --clear`);
  }
  return Promise.all(
    [
      [site, 8090],
      [supabase(), 54321],
    ].map(
      ([handler, port]) =>
        new Promise((resolve, reject) => {
          const server = http.createServer(handler).on('error', reject);
          server.listen(port, () => resolve(server));
        }),
    ),
  );
}

module.exports = { start, answerKey, SITE: `http://localhost:8090${BASE}` };
