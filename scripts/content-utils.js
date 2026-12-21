const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Same slug always maps to the same UUID, so re-running the seed updates
// questions in place instead of duplicating them.
function slugToUuid(slug) {
  const hex = crypto.createHash('sha1').update(`larpversity:${slug}`).digest('hex');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const CONCEPT_FIELDS = ['id', 'term', 'definition', 'example', 'sayIt'];

// Must match src/lib/arrange.ts: the client joins its arrangement the same way.
const SEP = ' | ';
const norm = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const scrambleKey = (id, text) => parseInt(crypto.createHash('sha1').update(`${id}:${text}`).digest('hex').slice(0, 8), 16);

// Matching and ordering questions are written as pairs or items in the
// correct order. The database gets them in a fixed scrambled order (the API
// exposes choices, so they must not give the answer away), and the
// answer becomes the correct arrangement joined with SEP.
function expandQuestion(q, problems) {
  if (q.kind !== 'ordering' && q.kind !== 'matching') return q;
  const correct = q.kind === 'ordering' ? q.items : (q.pairs ?? []).map((p) => p[1]);
  const lefts = q.kind === 'matching' ? (q.pairs ?? []).map((p) => p[0]) : [];
  if (!Array.isArray(correct) || correct.length < 3 || correct.length > 6) {
    problems.push(`${q.id}: ${q.kind} needs 3 to 6 ${q.kind === 'ordering' ? 'items' : 'pairs'}`);
    return q;
  }
  for (const text of [...correct, ...lefts]) {
    // Plain ASCII only, so JavaScript and Postgres normalize it identically.
    if (typeof text !== 'string' || text !== text.trim() || !/^[\x20-\x7e]+$/.test(text) || text.includes('|')) {
      problems.push(`${q.id}: entries must be trimmed, non-empty plain ASCII without "|": ${JSON.stringify(text)}`);
    }
  }
  if (new Set(correct.map(norm)).size !== correct.length || new Set(lefts.map(norm)).size !== lefts.length) {
    problems.push(`${q.id}: entries must be unique (ignoring case and spacing)`);
  }
  // A fixed scramble per question, so the seed is stable. It must not match
  // the answer forwards or backwards, so try a few salts until one doesn't.
  const same = (list) => list.every((item, i) => item === correct[i]);
  let scrambled = correct;
  for (let salt = 0; salt < 50; salt++) {
    scrambled = [...correct].sort((a, b) => scrambleKey(`${q.id}:${salt}`, a) - scrambleKey(`${q.id}:${salt}`, b) || byText(a, b));
    if (!same(scrambled) && !same([...scrambled].reverse())) break;
  }
  if (same(scrambled) || same([...scrambled].reverse())) {
    problems.push(`${q.id}: couldn't find an order that hides the answer`);
  }
  const { items, pairs, ...rest } = q;
  return {
    ...rest,
    choices: q.kind === 'ordering' ? scrambled : [...lefts, ...scrambled],
    answer: correct.join(SEP),
  };
}

function readJsonDir(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({ id: path.basename(file, '.json'), ...JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) }));
}

// Reads content/questions and content/concepts and checks that they fit
// together. Throws a list of every problem so the seed never goes out broken.
function loadContent(root) {
  const tracks = readJsonDir(path.join(root, 'content', 'questions'));
  const conceptFiles = readJsonDir(path.join(root, 'content', 'concepts'));
  const problems = [];

  const concepts = [];
  for (const file of conceptFiles) {
    for (const concept of file.concepts) {
      for (const field of CONCEPT_FIELDS) {
        if (typeof concept[field] !== 'string' || !concept[field].trim()) {
          problems.push(`concept ${concept.id ?? '?'} in ${file.id}.json is missing "${field}"`);
        }
      }
      if ('daily' in concept && typeof concept.daily !== 'boolean') {
        problems.push(`concept ${concept.id} in ${file.id}.json has a non-boolean "daily"`);
      }
      concepts.push({ ...concept, track: file.id });
    }
  }
  const conceptIds = new Set();
  for (const c of concepts) {
    if (conceptIds.has(c.id)) problems.push(`duplicate concept id ${c.id}`);
    conceptIds.add(c.id);
  }

  for (const track of tracks) {
    track.questions = track.questions.map((q) => expandQuestion(q, problems));
  }

  const conceptOfQuestion = new Map();
  for (const track of tracks) {
    for (const q of track.questions) {
      if (!q.concept) problems.push(`question ${q.id} has no concept`);
      else if (!conceptIds.has(q.concept)) problems.push(`question ${q.id} points to unknown concept ${q.concept}`);
      conceptOfQuestion.set(q.id, q.concept);
    }
  }
  const trackIds = new Set(tracks.map((t) => t.id));
  for (const file of conceptFiles) {
    if (!trackIds.has(file.id)) problems.push(`content/concepts/${file.id}.json has no matching question track`);
  }

  if (problems.length) throw new Error(`Content problems:\n- ${problems.join('\n- ')}`);
  return { tracks, concepts, conceptOfQuestion };
}

// The app's copy of the path: question slugs swapped for database ids, plus
// the concepts each lesson teaches (in the order they first appear).
function buildPathForApp(learningPath, conceptOfQuestion) {
  return {
    nodes: learningPath.nodes.map((node) => ({
      ...node,
      lessons: node.lessons.map((slugs) => slugs.map(slugToUuid)),
      lessonConcepts: node.lessons.map((slugs) => [...new Set(slugs.map((slug) => conceptOfQuestion.get(slug)))]),
    })),
  };
}

// The app's copy of the concept cards, and which card explains each question.
function buildConceptsForApp({ tracks, concepts }) {
  const questionConcept = {};
  for (const track of tracks) {
    for (const q of track.questions) questionConcept[slugToUuid(q.id)] = q.concept;
  }
  // Library order follows the tracks' sortOrder, so Engineer Speak comes first.
  const order = new Map(tracks.map((t) => [t.id, t.sortOrder ?? 0]));
  const sorted = [...concepts].sort((a, b) => order.get(a.track) - order.get(b.track));
  const trackList = [...tracks]
    .sort((a, b) => order.get(a.id) - order.get(b.id))
    .map((t) => ({ id: t.id, name: t.name }));
  return { tracks: trackList, concepts: sorted, questionConcept };
}

// Question pools for the daily challenge and the weekly interview set. The
// app picks from these by date, so everyone gets the same set with no request.
function buildPracticeSetsForApp({ tracks }) {
  const all = tracks.flatMap((t) => t.questions);
  const ids = (qs) => qs.map((q) => slugToUuid(q.id)).sort();
  return {
    daily: {
      beginner: ids(all.filter((q) => q.difficulty === 'beginner')),
      intermediate: ids(all.filter((q) => q.difficulty === 'intermediate')),
      hard: ids(all.filter((q) => q.difficulty === 'advanced' || q.difficulty === 'master')),
    },
    interview: ids(all.filter((q) => q.interviewStyle)),
  };
}

module.exports = { SEP, buildConceptsForApp, buildPracticeSetsForApp, buildPathForApp, loadContent, slugToUuid };
