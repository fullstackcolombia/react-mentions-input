/**
 * Immutable undo/redo (MI-04). The box is controlled from React, which breaks the native undo, so
 * each step keeps the text, the mentions and the caret.
 */
import type { MentionsModel, TextSelection } from './types';

export const HISTORY_LIMIT = 100;
/** Keystrokes closer than this are undone together. */
export const GROUP_DELAY_MS = 800;

export interface Snapshot {
  model: MentionsModel;
  selection: TextSelection;
}

/** Only `typing` and `delete` are grouped; a `mention` or a `paste` is always its own step. */
export type EditKind = 'typing' | 'delete' | 'mention' | 'paste' | 'other';

export interface EditInfo {
  kind: EditKind;
  /** Selection right before the edit; a moved caret closes the current group. */
  before: TextSelection;
  /** Timestamp in milliseconds. */
  time: number;
}

export interface History {
  past: readonly Snapshot[];
  present: Snapshot;
  future: readonly Snapshot[];
  /** The edit that produced `present`, while it can still absorb more keystrokes. */
  group: { kind: EditKind; time: number } | null;
}

export function createHistory(present: Snapshot): History {
  return { past: [], present, future: [], group: null };
}

function sameContent(a: MentionsModel, b: MentionsModel): boolean {
  return (
    a.plainText === b.plainText &&
    a.mentions.length === b.mentions.length &&
    a.mentions.every((m, i) => m.id === b.mentions[i]!.id && m.start === b.mentions[i]!.start)
  );
}

function joinsGroup(history: History, { kind, before, time }: EditInfo): boolean {
  const { group, present } = history;
  return (
    (kind === 'typing' || kind === 'delete') &&
    group?.kind === kind &&
    time - group.time <= GROUP_DELAY_MS &&
    before.start === present.selection.start &&
    before.end === present.selection.end
  );
}

/** Records an edit. A change of caret alone updates the present without adding a step. */
export function record(history: History, next: Snapshot, edit: EditInfo): History {
  if (sameContent(history.present.model, next.model)) return { ...history, present: next };
  const past = joinsGroup(history, edit)
    ? history.past
    : [...history.past, history.present].slice(-HISTORY_LIMIT);
  return { past, present: next, future: [], group: { kind: edit.kind, time: edit.time } };
}

/** Returns the same object when there is nothing to undo. */
export function undo(history: History): History {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    group: null,
  };
}

/** Returns the same object when there is nothing to redo. */
export function redo(history: History): History {
  const [next, ...future] = history.future;
  if (!next) return history;
  return { past: [...history.past, history.present], present: next, future, group: null };
}
