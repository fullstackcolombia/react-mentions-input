/**
 * Reads the stored markup `<trigger>[label](id)` (MI-02), compatible with the default format of
 * `react-mentions`.
 *
 * The scan is a single forward pass with no regex over the whole value, so it stays linear for any
 * input. Rules:
 * - Inside label and id, `\` escapes `\ [ ] ( )`; before any other character it is literal.
 * - The label ends at the first unescaped `](` and the id at the first unescaped `)`, so unescaped
 *   brackets or parentheses in `react-mentions` data are read as written.
 * - A new `<trigger>[` restarts the candidate, a line break cancels it, and anything left
 *   incomplete stays as text.
 * - In plain text, a `\` run between a trigger and `[` is an escape written by `serializeMentions`:
 *   `2n + 1` backslashes mean `n` backslashes and a literal `[`.
 */
import { DEFAULT_TRIGGERS } from './trigger-chars';
import type { Mention, MentionsModel } from './types';

const ESCAPABLE = '\\[]()';

interface Candidate {
  /** Offset of the trigger in the markup. */
  from: number;
  trigger: string;
  label: string;
  id: string;
  inId: boolean;
}

/** Undoes the plain text escapes of `value.slice(from, to)`. */
function decodeText(value: string, from: number, to: number, triggers: Set<string>): string {
  let out = '';
  let copied = from;
  for (let i = from; i < to; i++) {
    if (!triggers.has(value.charAt(i))) continue;
    let end = i + 1;
    while (value[end] === '\\') end++;
    const slashes = end - i - 1;
    if (slashes % 2 === 1 && value[end] === '[') {
      out += value.slice(copied, i + 1) + '\\'.repeat((slashes - 1) / 2);
      copied = end;
    }
    i = end - 1;
  }
  return out + value.slice(copied, to);
}

/** The set of characters that open mentions for a given configuration. */
function openers(triggers: readonly string[] | undefined): Set<string> {
  return new Set(triggers ?? DEFAULT_TRIGGERS);
}

/**
 * Splits a stored value into plain text and mentions. Positions are UTF-16 offsets in the plain
 * text, where a mention reads as trigger + label (`@Ana Ruiz`).
 *
 * @param value Stored markup.
 * @param triggers Characters that open a mention; defaults to `DEFAULT_TRIGGERS`.
 */
export function parseMarkup(value: string, triggers?: readonly string[]): MentionsModel {
  const open = openers(triggers);
  // Escapes of the default triggers are honoured even with a narrower list, matching the writer.
  const escaped = new Set([...DEFAULT_TRIGGERS, ...open]);
  const mentions: Mention[] = [];
  let plainText = '';
  let copied = 0;
  let current: Candidate | null = null;

  for (let i = 0; i < value.length; i++) {
    const char = value.charAt(i);
    const next = value.charAt(i + 1);
    if (open.has(char) && next === '[') {
      current = { from: i, trigger: char, label: '', id: '', inId: false };
      i++;
    } else if (!current) {
      continue;
    } else if (char === '\n' || char === '\r') {
      current = null;
    } else if (char === '\\' && next !== '' && ESCAPABLE.includes(next)) {
      current[current.inId ? 'id' : 'label'] += next;
      i++;
    } else if (!current.inId && char === ']' && next === '(') {
      if (current.label) {
        current.inId = true;
        i++;
      } else current = null;
    } else if (current.inId && char === ')') {
      if (current.id) {
        const { trigger, label, id, from } = current;
        plainText += decodeText(value, copied, from, escaped);
        const start = plainText.length;
        plainText += trigger + label;
        mentions.push({ trigger, id, label, start, end: plainText.length });
        copied = i + 1;
      }
      current = null;
    } else {
      current[current.inId ? 'id' : 'label'] += char;
    }
  }
  plainText += decodeText(value, copied, value.length, escaped);
  return { plainText, mentions };
}

/** The mentions of a stored value, in order of appearance. */
export function parseMentions(value: string, triggers?: readonly string[]): Mention[] {
  return parseMarkup(value, triggers).mentions;
}

/** The stored value as the user reads it, with each mention as trigger + label. */
export function toPlainText(value: string, triggers?: readonly string[]): string {
  return parseMarkup(value, triggers).plainText;
}
