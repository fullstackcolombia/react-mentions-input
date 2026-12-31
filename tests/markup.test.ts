import { describe, expect, it } from 'vitest';
import { createMention, MentionsError, parseMentions, toPlainText } from '../src/server';
import { parseMarkup } from '../src/core/parse';
import { serializeMentions } from '../src/core/serialize';

const roundTrip = (value: string) => serializeMentions(parseMarkup(value));

describe('markup', () => {
  it('reads react-mentions data with trigger + label as plain text', () => {
    const value = 'Hi @[Ana Ruiz](u1), see #[urgent](t1)';
    expect(toPlainText(value)).toBe('Hi @Ana Ruiz, see #urgent');
    expect(parseMentions(value)).toEqual([
      { trigger: '@', id: 'u1', label: 'Ana Ruiz', start: 3, end: 12 },
      { trigger: '#', id: 't1', label: 'urgent', start: 18, end: 25 },
    ]);
    expect(parseMentions(value, ['#']).map((m) => m.id)).toEqual(['t1']);
  });

  it('reads unescaped brackets and parentheses in labels', () => {
    expect(parseMentions('@[Ana (Ops) [QA]](u1)')[0]?.label).toBe('Ana (Ops) [QA]');
  });

  it('round trips accents, emojis, brackets, parentheses and backslashes', () => {
    const item = { id: 'a(1)\\[x]', label: 'José 😀 [Ops] (x) \\ ñ](' };
    const value = createMention('@', item);
    expect(parseMentions(value)[0]).toMatchObject(item);
    expect(roundTrip(`á ${value} 😀`)).toBe(`á ${value} 😀`);
  });

  it.each(['@[x](y)', '@\\[x](y)', '@\\\\[x](y)', 'a #[b] $[', '@@[x](y)\\', 'C:\\dir @\\ ['])(
    'keeps typed text %j as text after saving',
    (plainText) => {
      const stored = serializeMentions({ plainText, mentions: [] });
      expect(parseMarkup(stored)).toEqual({ plainText, mentions: [] });
    },
  );

  it('keeps a mention that follows typed look-alike text', () => {
    const model = parseMarkup(createMention('@', { id: '1', label: 'A' }));
    const plainText = `@[\\${model.plainText}`;
    const stored = serializeMentions({
      plainText,
      mentions: [{ ...model.mentions[0]!, start: 3, end: 5 }],
    });
    expect(parseMarkup(stored).plainText).toBe(plainText);
    expect(parseMentions(stored)).toHaveLength(1);
  });

  it('needs the same list for a custom trigger', () => {
    const plainText = ':[x](y)';
    expect(toPlainText(serializeMentions({ plainText, mentions: [] }, [':']), [':'])).toBe(
      plainText,
    );
    expect(parseMentions(':[smile](1)', [':'])).toHaveLength(1);
  });

  it('does not take markdown links or images for mentions', () => {
    const value = 'a [t](u) ![alt](url) **[b](u)** "[c](u)"';
    expect(parseMentions(value)).toEqual([]);
    expect(serializeMentions({ plainText: value, mentions: [] })).toBe(value);
  });

  it.each(['@[Ana', '@[Ana](u1', '@[](u1)', '@[Ana]()', '@[An\na](1)', '@[Ana] (1)'])(
    'treats incomplete markup %j as text',
    (value) => {
      expect(parseMarkup(value)).toEqual({ plainText: value, mentions: [] });
    },
  );

  it.each(['@[', '@[a](', '@\\', '\\', '@[\\]', '@[a]'])(
    'stays fast with 100 000 characters of %j',
    (chunk) => {
      const value = chunk.repeat(Math.ceil(100_000 / chunk.length));
      const started = performance.now();
      serializeMentions(parseMarkup(value));
      parseMarkup(`@[${value}`);
      expect(performance.now() - started).toBeLessThan(500);
    },
  );

  it('rejects unusable triggers and empty items', () => {
    for (const char of ['', 'ab', 'a', ' ', '[', '\\', '😀']) {
      expect(() => createMention(char, { id: '1', label: 'x' })).toThrow(MentionsError);
    }
    expect(() => createMention('@', { id: '', label: 'x' })).toThrow(MentionsError);
  });
});
