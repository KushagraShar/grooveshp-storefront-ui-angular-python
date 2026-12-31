/** Compares texts as a visitor means them: neither case nor accents count. */
const collator = new Intl.Collator('en', { usage: 'search', sensitivity: 'base' });

/** Where `part` begins in `text`, or -1. */
function indexIn(text: string, part: string): number {
  const exact = text.indexOf(part);
  for (let at = 0; at + part.length <= text.length; at++) {
    if (at === exact || collator.compare(text.slice(at, at + part.length), part) === 0) return at;
  }
  return -1;
}

/** How well a text answers a search: 0 is all of it, 1 its beginning, 2 anywhere in it; `null` not at all. */
function score(given: string, search: string): number | null {
  const text = given.normalize('NFC');
  const at = indexIn(text, search);
  if (at === -1) return null;
  if (text.length === search.length) return 0;
  return at === 0 ? 1 : 2;
}

/** The best score of several texts of an item. */
function bestScore(texts: readonly string[], search: string): number | null {
  const scores = texts.map(text => score(text, search)).filter(found => found !== null);
  return scores.length ? Math.min(...scores) : null;
}

export interface FilterOptions<T> {
  textsOf: (item: T) => readonly string[];
  /** Titles and lines between items: they stay where they are, and the items between two of them are sorted on their own. */
  isStructural: (item: T) => boolean;
}

/** The items a search finds, the best answers first. Groups without any are left out. */
export function filterGroups<T>(groups: readonly (readonly T[])[], given: string, { textsOf, isStructural }: FilterOptions<T>): readonly (readonly T[])[] {
  if (!given) return groups;
  const search = given.normalize('NFC');
  return groups.map((group) => {
    const found: T[] = [];
    let section: { item: T; score: number }[] = [];
    const endSection = () => {
      found.push(...section.sort((a, b) => a.score - b.score).map(({ item }) => item));
      section = [];
    };
    for (const item of group) {
      if (isStructural(item)) {
        endSection();
        found.push(item);
        continue;
      }
      const itemScore = bestScore(textsOf(item), search);
      if (itemScore !== null) section.push({ item, score: itemScore });
    }
    endSection();
    return found;
  }).filter(group => group.some(item => !isStructural(item)));
}
