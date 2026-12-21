// Matching and ordering questions send their whole arrangement as one string,
// so the server grades them with the same text comparison as everything else.
// The seed script builds answers the same way (scripts/content-utils.js).
export const SEP = ' | ';

export function joinArrangement(items: string[]) {
  return items.join(SEP);
}

export function splitArrangement(text: string) {
  return text.split(SEP);
}

// Matching choices are the left column in order, then the right column.
export function matchingColumns(choices: string[]) {
  if (choices.length % 2 !== 0) throw new Error('Matching choices must have two equal columns.');
  const half = choices.length / 2;
  return { lefts: choices.slice(0, half), rights: choices.slice(half) };
}
