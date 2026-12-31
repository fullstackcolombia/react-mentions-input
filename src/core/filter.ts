/** Accent and case insensitive search over the items of a trigger (MI-04). */
import type { MentionItem } from './types';

/** `[start, end)` offsets in the original label. */
export type MatchRange = [start: number, end: number];

export interface FilteredItem<T extends MentionItem = MentionItem> {
  item: T;
  /** Parts of the label to highlight; empty when only a keyword matched. */
  ranges: MatchRange[];
}

interface Folded {
  text: string;
  /** For each unit of `text`, the offsets of the original character it came from. */
  starts: number[];
  ends: number[];
}

/**
 * Lowercases and strips accents. Decomposing changes lengths, so it goes character by character and
 * remembers where each one came from.
 */
function fold(original: string): Folded {
  const folded: Folded = { text: '', starts: [], ends: [] };
  let offset = 0;
  for (const char of original) {
    const plain = char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const end = offset + char.length;
    for (let i = 0; i < plain.length; i++) {
      folded.starts.push(offset);
      folded.ends.push(end);
    }
    // A lone combining mark (already decomposed input) belongs to the previous character.
    if (!plain && folded.ends.length) folded.ends[folded.ends.length - 1] = end;
    folded.text += plain;
    offset = end;
  }
  return folded;
}

/** Offset of the first match that starts a word, else of the first match, else -1. */
function findAt(text: string, query: string): number {
  const first = text.indexOf(query);
  for (let at = first; at !== -1; at = text.indexOf(query, at + 1)) {
    if (at === 0 || /[^\p{L}\p{N}]/u.test(text.charAt(at - 1))) return at;
  }
  return first;
}

/** Lower is better: exact, prefix, word prefix, inside a word. */
function score(text: string, query: string, at: number): number {
  if (at === 0) return text.length === query.length ? 0 : 1;
  return /[^\p{L}\p{N}]/u.test(text.charAt(at - 1)) ? 2 : 3;
}

function match<T extends MentionItem>(item: T, query: string) {
  const label = fold(item.label);
  const at = findAt(label.text, query);
  if (at !== -1) {
    const range: MatchRange = [label.starts[at]!, label.ends[at + query.length - 1]!];
    return { item, ranges: [range], rank: score(label.text, query, at) };
  }
  let rank = Infinity;
  for (const keyword of item.keywords ?? []) {
    const { text } = fold(keyword);
    const found = findAt(text, query);
    if (found !== -1) rank = Math.min(rank, 4 + score(text, query, found));
  }
  return rank === Infinity ? null : { item, ranges: [], rank };
}

/**
 * Items matching the query, best first; ties keep the given order. Label matches always go before
 * keyword matches.
 *
 * @param items Candidates.
 * @param query Text typed after the trigger; trailing spaces are ignored.
 * @param maxItems How many to return.
 */
export function filterItems<T extends MentionItem>(
  items: readonly T[],
  query: string,
  maxItems = 8,
): FilteredItem<T>[] {
  const needle = fold(query.trim()).text;
  if (!needle) return items.slice(0, maxItems).map((item) => ({ item, ranges: [] }));
  return items
    .map((item) => match(item, needle))
    .filter((found) => found !== null)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, maxItems)
    .map(({ item, ranges }) => ({ item, ranges }));
}

/** Whether two labels are the same ignoring case, accents and outer spaces. */
export function sameLabel(a: string, b: string): boolean {
  return fold(a.trim()).text === fold(b.trim()).text;
}
