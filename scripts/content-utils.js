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

module.exports = { buildConceptsForApp, buildPathForApp, loadContent, slugToUuid };
