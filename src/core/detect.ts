/** Finds the trigger being typed at the caret (MI-04). */
import type { Mention } from './types';

/** Longest query still considered a search; keeps a stray `@` from matching a whole paragraph. */
export const MAX_QUERY_LENGTH = 50;
/** Spaces allowed in a query, enough for long names such as "Ana María de la Cruz". */
export const MAX_QUERY_SPACES = 4;

export interface TriggerRule {
  char: string;
  /** Whether the query may contain spaces. Defaults to true. */
  allowSpaces?: boolean;
}

export interface ActiveTrigger {
  trigger: string;
  query: string;
  /** Offset of the trigger character. */
  start: number;
  /** The caret: `[start, end)` is what a picked suggestion replaces. */
  end: number;
}

/** A trigger only counts at the start, right after a mention or after these, which rules out e-mail addresses and `C#`. */
const BOUNDARY = /[\s([{<"'¿¡«“‘—-]/;

function isQuery(query: string, allowSpaces: boolean): boolean {
  if (/^\s/.test(query)) return false;
  const spaces = query.match(/\s/g)?.length ?? 0;
  if (!allowSpaces) return spaces === 0;
  return spaces <= MAX_QUERY_SPACES && !/\s\s/.test(query);
}

/**
 * The nearest trigger before the caret that can still be completed, or `null`. It never looks past
 * a line break or into an existing mention.
 *
 * @param text Plain text.
 * @param caret Caret offset; do not call it while there is a non empty selection.
 * @param mentions Mentions of that text.
 * @param rules Configured triggers.
 */
export function detectTrigger(
  text: string,
  caret: number,
  mentions: readonly Mention[],
  rules: readonly TriggerRule[],
): ActiveTrigger | null {
  if (mentions.some((m) => m.start < caret && caret < m.end)) return null;
  const floor = mentions.reduce((max, m) => (m.end <= caret ? Math.max(max, m.end) : max), 0);
  const lowest = Math.max(floor, caret - MAX_QUERY_LENGTH - 1);
  for (let start = caret - 1; start >= lowest; start--) {
    const char = text.charAt(start);
    if (char === '\n' || char === '\r') return null;
    const rule = rules.find((r) => r.char === char);
    if (!rule || (start > floor && !BOUNDARY.test(text.charAt(start - 1)))) continue;
    const query = text.slice(start + 1, caret);
    if (isQuery(query, rule.allowSpaces ?? true)) {
      return { trigger: char, query, start, end: caret };
    }
  }
  return null;
}
