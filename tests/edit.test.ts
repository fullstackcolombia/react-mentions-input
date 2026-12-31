import { describe, expect, it } from 'vitest';
import {
  applyTextChange,
  diffMentions,
  insertMention,
  replaceRange,
  replaceWithin,
} from '../src/core/edit';
import { parseMarkup } from '../src/core/parse';
import { serializeMentions } from '../src/core/serialize';

const caret = (at: number) => ({ start: at, end: at });

/** Replaces `[start, end)` with `text`, the way a text box reports it. */
function type(value: string, start: number, end: number, text: string, before = { start, end }) {
  const model = parseMarkup(value);
  const next = model.plainText.slice(0, start) + text + model.plainText.slice(end);
  const result = applyTextChange(model, next, before, caret(start + text.length));
  return { ...result, value: serializeMentions(result.model) };
}

// Plain text: "a @Ana b", mention at [2, 6).
const VALUE = 'a @[Ana](1) b';
// Plain text: "@Ana@Bo", two adjacent mentions.
const PAIR = '@[Ana](1)@[Bo](2)';

describe('applyTextChange', () => {
  it('keeps mentions when writing before and after them', () => {
    expect(type(VALUE, 0, 0, 'x').value).toBe('xa @[Ana](1) b');
    expect(type(VALUE, 2, 2, 'x').value).toBe('a x@[Ana](1) b');
    expect(type(VALUE, 6, 6, 'x').value).toBe('a @[Ana](1)x b');
    expect(type(PAIR, 0, 0, 'x').value).toBe(`x${PAIR}`);
    expect(type(PAIR, 4, 4, ' ').value).toBe('@[Ana](1) @[Bo](2)');
    expect(type(PAIR, 7, 7, '!').value).toBe(`${PAIR}!`);
  });

  it('replaces the whole mention with what is typed inside it', () => {
    const result = type(VALUE, 4, 4, 'x');
    expect(result.value).toBe('a x b');
    expect(result.selection).toEqual(caret(3));
    expect(result.removed.map((m) => m.id)).toEqual(['1']);
  });

  it('removes the whole mention with Backspace or Delete on its border', () => {
    const backspace = type(VALUE, 5, 6, '', caret(6));
    expect([backspace.value, backspace.selection]).toEqual(['a  b', caret(2)]);
    const del = type(VALUE, 2, 3, '', caret(2));
    expect([del.value, del.selection]).toEqual(['a  b', caret(2)]);
    expect(type(PAIR, 3, 4, '', caret(4)).value).toBe('@[Bo](2)');
    expect(type(PAIR, 4, 5, '', caret(4)).value).toBe('@[Ana](1)');
  });

  it('leaves the mention when deleting just outside it', () => {
    expect(type(VALUE, 1, 2, '', caret(2)).value).toBe('a@[Ana](1) b');
    expect(type(VALUE, 6, 7, '', caret(6)).value).toBe('a @[Ana](1)b');
  });

  it('handles replacements and cuts that span several mentions', () => {
    const value = 'x @[Ana](1) y @[Bo](2) z';
    const result = type(value, 4, 10, '-');
    expect(result.value).toBe('x - z');
    expect(result.removed).toHaveLength(2);
    expect(type(value, 0, 7, '').value).toBe('y @[Bo](2) z');
  });

  it('uses the selection to tell repeated text apart', () => {
    // "a@aa": deleting before the mention, then deleting right after it.
    expect(type('a@[aa](1)', 0, 1, '', caret(1)).value).toBe('@[aa](1)');
    expect(type('@[aa](1)aa', 3, 4, '', caret(3)).value).toBe('@[aa](1)a');
    expect(type('@[aa](1)aa', 3, 4, '', caret(4)).value).toBe('@[aa](1)a');
    expect(type('@[aa](1)a', 2, 3, '', caret(3)).value).toBe('a');
  });

  it('copes with a replacement away from the caret, as autocorrect does', () => {
    const model = parseMarkup('teh @[Ana](1) ');
    const result = applyTextChange(model, 'the @Ana ', caret(9), caret(9));
    expect(serializeMentions(result.model)).toBe('the @[Ana](1) ');
    const dropped = applyTextChange(model, '@Ana teh ', { start: 0, end: 4 }, { start: 0, end: 4 });
    expect(dropped.model.plainText).toBeTruthy();
  });

  it('pastes a fragment with its mentions', () => {
    const result = replaceRange(parseMarkup('ab'), caret(1), parseMarkup(PAIR));
    expect(serializeMentions(result.model)).toBe(`a${PAIR}b`);
    expect(result.added.map((m) => m.start)).toEqual([1, 5]);
  });

  it('inserts a picked mention over the query', () => {
    const result = insertMention(parseMarkup('hi @an'), { start: 3, end: 6 }, '@', {
      id: '1',
      label: 'Ana',
    });
    expect(serializeMentions(result!.model)).toBe('hi @[Ana](1) ');
    expect(result!.selection).toEqual(caret(8));
    const spaced = insertMention(parseMarkup('@a x'), { start: 0, end: 2 }, '@', {
      id: '1',
      label: 'Ana',
    });
    expect([spaced!.model.plainText, spaced!.selection]).toEqual(['@Ana x', caret(5)]);
  });
});

describe('maxLength', () => {
  const item = { id: '1', label: 'Ana' };

  it('never inserts part of a mention', () => {
    const model = parseMarkup('hi @a');
    const range = { start: 3, end: 5 };
    expect(insertMention(model, range, '@', item, 6)).toBeNull();
    expect(insertMention(model, range, '@', item, 7)?.model.plainText).toBe('hi @Ana');
    const pasted = replaceWithin(parseMarkup('ab'), caret(2), parseMarkup('x @[Ana](1)'), 7);
    expect(pasted.model).toEqual({ plainText: 'abx ', mentions: [] });
  });

  it('trims typed text without splitting a surrogate pair', () => {
    const result = applyTextChange(parseMarkup('ab'), 'ab😀', caret(2), caret(4), 3);
    expect(result.model.plainText).toBe('ab');
  });

  it('diffs mentions between two models', () => {
    const { added, removed } = diffMentions(parseMarkup(PAIR), parseMarkup('@[Bo](2) @[Cy](3)'));
    expect([added.map((m) => m.id), removed.map((m) => m.id)]).toEqual([['3'], ['1']]);
  });
});
