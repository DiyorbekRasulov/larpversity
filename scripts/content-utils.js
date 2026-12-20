const crypto = require('crypto');

// Same slug always maps to the same UUID, so re-running the seed updates
// questions in place instead of duplicating them.
function slugToUuid(slug) {
  const hex = crypto.createHash('sha1').update(`larpversity:${slug}`).digest('hex');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

// The app's copy of the path: question slugs swapped for database ids.
function buildPathForApp(learningPath) {
  return {
    nodes: learningPath.nodes.map((node) => ({
      ...node,
      lessons: node.lessons.map((slugs) => slugs.map(slugToUuid)),
    })),
  };
}

module.exports = { buildPathForApp, slugToUuid };
