// Track ids, used to pre-render each practice page for the static web build.
// Must match the files in content/questions (checked by content.test.ts).
// A track added to the database without redeploying still works from inside
// the app, but a refresh or shared link to its page shows the 404 page.
export const TRACK_IDS = [
  'terminology',
  'fundamentals',
  'data-structures',
  'algorithms',
  'systems-memory',
  'operating-systems',
  'networking',
  'databases',
  'system-design',
  'linux',
  'full-stack',
  'frameworks',
  'distributed-systems',
  'quant',
  'git',
  'cloud-devops',
  'security',
];
