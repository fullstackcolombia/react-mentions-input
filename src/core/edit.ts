/**
 * Applies edits of the plain text to the model (MI-03).
 *
 * Mentions are atomic: an edit that removes any of their characters, or inserts between them,
 * takes the whole mention out and leaves only what was typed, so an id never survives with half a
 * name. Edits touching just the outer border keep the mention.
 */
import { assertTrigger } from './trigger-chars';
import { singleLineText } from './serialize';
import type { Mention, MentionItem, MentionsModel, TextSelection } from './types';

export interface EditResult {
  model: MentionsModel;
  /** Where the caret must be placed; differs from the browser's when a mention was swallowed. */
  selection: TextSelection;
  added: Mention[];
  removed: Mention[];
}

/**
 * Replaces `[range.start, range.end)` with a fragment (typed text, a paste or a new mention).
 * The range grows to cover every mention it cuts.
 */
export function replaceRange(
  model: MentionsModel,
  range: TextSelection,
  fragment: MentionsModel,
): EditResult {
  let { start, end } = range;
  const removed = model.mentions.filter((m) => m.start < range.end && m.end > range.start);
  for (const mention of removed) {
    start = Math.min(start, mention.start);
    end = Math.max(end, mention.end);
  }
  const delta = fragment.plainText.length - (end - start);
  const shift = (mention: Mention, by: number): Mention => ({
    ...mention,
    start: mention.start + by,
    end: mention.end + by,
  });
  const added = fragment.mentions.map((m) => shift(m, start));
  const before = model.mentions.filter((m) => m.end <= start);
  const after = model.mentions.filter((m) => m.start >= end && !removed.includes(m));
  const caret = start + fragment.plainText.length;
  return {
    model: {
      plainText: model.plainText.slice(0, start) + fragment.plainText + model.plainText.slice(end),
      mentions: [...before, ...added, ...after.map((m) => shift(m, delta))],
    },
    selection: { start: caret, end: caret },
    added,
    removed,
  };
}

/** The start of a fragment that fits in `room`, never cutting a mention or a surrogate pair. */
export function fitFragment(fragment: MentionsModel, room: number): MentionsModel {
  const { plainText, mentions } = fragment;
  if (plainText.length <= room) return fragment;
  let cut = Math.max(room, 0);
  cut = mentions.find((m) => m.start < cut && m.end > cut)?.start ?? cut;
  if (/[\uD800-\uDBFF]/.test(plainText.charAt(cut - 1))) cut--;
  return { plainText: plainText.slice(0, cut), mentions: mentions.filter((m) => m.end <= cut) };
}

/** `replaceRange` that keeps the plain text within `maxLength` by shortening the fragment. */
export function replaceWithin(
  model: MentionsModel,
  range: TextSelection,
  fragment: MentionsModel,
  maxLength = Infinity,
): EditResult {
  const result = replaceRange(model, range, fragment);
  const excess = result.model.plainText.length - maxLength;
  if (excess <= 0 || !fragment.plainText) return result;
  return replaceRange(model, range, fitFragment(fragment, fragment.plainText.length - excess));
}

/** Mentions gained and lost between two models, as happens when undoing. */
export function diffMentions(previous: MentionsModel, next: MentionsModel) {
  const key = (m: Mention) => JSON.stringify([m.trigger, m.id, m.label]);
  const left = [...previous.mentions];
  const added = next.mentions.filter((mention) => {
    const at = left.findIndex((other) => key(other) === key(mention));
    if (at !== -1) left.splice(at, 1);
    return at === -1;
  });
  return { added, removed: left };
}

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/**
 * Finds which part of `previous` was replaced. The selections settle cases a text diff cannot, such
 * as which `a` of `aa` was deleted: the edit starts at the lower of both carets and ends where the
 * text after the new caret begins. Drops and other edits that break that rule use a plain diff.
 */
function findEdit(previous: string, next: string, before: TextSelection, after: TextSelection) {
  const prefix = commonPrefix(previous, next);
  const caretStart = Math.min(before.start, after.end);
  let start = caretStart;
  let end = previous.length - (next.length - after.end);
  if (prefix < caretStart || end < start || previous.slice(end) !== next.slice(after.end)) {
    start = prefix;
    const max = Math.min(previous.length, next.length) - prefix;
    let suffix = 0;
    while (suffix < max && previous.at(-1 - suffix) === next.at(-1 - suffix)) suffix++;
    end = previous.length - suffix;
  }
  return { start, end, text: next.slice(start, next.length - (previous.length - end)) };
}

/**
 * Updates the model after the text box changed.
 *
 * @param model State before the change.
 * @param nextText Text now in the box.
 * @param before Selection before the change.
 * @param after Selection after the change.
 * @param maxLength Longest plain text allowed; what does not fit of the insertion is dropped.
 * @returns The new model, the caret to set, and the mentions lost. When a mention was swallowed,
 * `model.plainText` differs from `nextText` and has to be written back to the box.
 */
export function applyTextChange(
  model: MentionsModel,
  nextText: string,
  before: TextSelection,
  after: TextSelection,
  maxLength?: number,
): EditResult {
  if (nextText === model.plainText) return { model, selection: after, added: [], removed: [] };
  const { start, end, text } = findEdit(model.plainText, nextText, before, after);
  const fragment = { plainText: text, mentions: [] };
  const result = replaceWithin(model, { start, end }, fragment, maxLength);
  return result.model.plainText === nextText ? { ...result, selection: after } : result;
}

/**
 * Inserts a picked suggestion over `range` (the trigger and its query) and leaves the caret after a
 * space, reusing the one already there.
 *
 * @returns `null` when the mention does not fit in `maxLength`: it is never inserted in part.
 */
export function insertMention(
  model: MentionsModel,
  range: TextSelection,
  trigger: string,
  item: Pick<MentionItem, 'id' | 'label'>,
  maxLength = Infinity,
): EditResult | null {
  assertTrigger(trigger);
  const label = singleLineText(item.label);
  const text = trigger + label;
  const spaced = /^\s/.test(model.plainText.slice(range.end));
  const mentions = [{ trigger, id: item.id, label, start: 0, end: text.length }];
  const insert = (plainText: string) => replaceRange(model, range, { plainText, mentions });
  let result = insert(spaced ? text : `${text} `);
  // The space is the first thing to give up when there is no room.
  if (result.model.plainText.length > maxLength && !spaced) result = insert(text);
  if (result.model.plainText.length > maxLength) return null;
  const caret = result.selection.end + (spaced ? 1 : 0);
  return { ...result, selection: { start: caret, end: caret } };
}
