import { describe, expect, it } from 'vitest';
import {
  createHistory,
  HISTORY_LIMIT,
  record,
  redo,
  undo,
  type EditKind,
  type History,
} from '../src/core/history';
import { parseMarkup } from '../src/core/parse';

const snapshot = (value: string) => {
  const model = parseMarkup(value);
  const end = model.plainText.length;
  return { model, selection: { start: end, end } };
};

const push = (history: History, value: string, kind: EditKind, time: number) =>
  record(history, snapshot(value), { kind, time, before: history.present.selection });

const text = (history: History) => history.present.model.plainText;

describe('history', () => {
  it('groups continuous typing and keeps an inserted mention as its own step', () => {
    let history = createHistory(snapshot(''));
    history = push(history, '@', 'typing', 0);
    history = push(history, '@a', 'typing', 100);
    history = push(history, '@[Ana](1)', 'mention', 200);
    history = push(history, '@[Ana](1)!', 'typing', 300);
    history = undo(history);
    expect(text(history)).toBe('@Ana');
    history = undo(history);
    expect(text(history)).toBe('@a');
    expect(history.present.model.mentions).toEqual([]);
    expect(text(undo(history))).toBe('');
    expect(redo(history).present.model.mentions).toHaveLength(1);
  });

  it('starts a new step after a pause or a caret move', () => {
    let history = push(createHistory(snapshot('')), 'a', 'typing', 0);
    history = push(history, 'ab', 'typing', 5000);
    history = record(history, snapshot('abc'), {
      kind: 'typing',
      time: 5001,
      before: { start: 0, end: 0 },
    });
    expect(history.past).toHaveLength(3);
  });

  it('caps the past, drops the future on a new edit and ignores caret moves', () => {
    let history = createHistory(snapshot(''));
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) history = push(history, 'a'.repeat(i), 'paste', i);
    expect(history.past).toHaveLength(HISTORY_LIMIT);
    const undone = undo(history);
    expect(push(undone, 'z', 'typing', 0).future).toEqual([]);
    const moved = record(
      undone,
      { ...undone.present, selection: { start: 0, end: 0 } },
      {
        kind: 'other',
        time: 0,
        before: undone.present.selection,
      },
    );
    expect(moved.future).toHaveLength(1);
    expect(redo(history)).toBe(history);
    const empty = createHistory(snapshot(''));
    expect(undo(empty)).toBe(empty);
  });
});
