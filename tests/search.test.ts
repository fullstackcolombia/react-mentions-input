import { mapCaret } from '../src/core/caret';
import { describe, expect, it } from 'vitest';
import { detectTrigger } from '../src/core/detect';
import { filterItems } from '../src/core/filter';
import { parseMarkup } from '../src/core/parse';

const RULES = [{ char: '@' }, { char: '#', allowSpaces: false }];

/** Detects with the caret at the end of the value. */
const detect = (value: string) => {
  const { plainText, mentions } = parseMarkup(value);
  return detectTrigger(plainText, plainText.length, mentions, RULES);
};

describe('detectTrigger', () => {
  it.each(['@an', 'hi @an', '(@an', '¿@an', 'a\n@an'])('opens in %j', (text) => {
    expect(detect(text)).toMatchObject({ trigger: '@', query: 'an', end: text.length });
  });

  it.each([
    'correo@dominio.com',
    'C#',
    '@ an',
    '@an\nx',
    '@an  ',
    '#two words',
    '@a b c d e f',
    `@${'a'.repeat(51)}`,
    '@[Ana](1)',
    '@[Ana](1) x',
  ])('stays closed in %j', (value) => {
    expect(detect(value)).toBeNull();
  });

  it('allows spaces and picks the nearest trigger', () => {
    expect(detect('@Ana Ru')?.query).toBe('Ana Ru');
    expect(detect('@ana #urg')?.trigger).toBe('#');
    expect(detect('@[Ana](1) @bo')?.query).toBe('bo');
  });

  it('stays closed with the caret inside a mention', () => {
    const { plainText, mentions } = parseMarkup('@[Ana @x](1)');
    expect(detectTrigger(plainText, 7, mentions, RULES)).toBeNull();
  });
});

describe('filterItems', () => {
  const items = [
    { id: '1', label: 'María José' },
    { id: '2', label: 'Josefina' },
    { id: '3', label: 'José' },
    { id: '4', label: 'Pedro', keywords: ['josé'] },
    { id: '5', label: 'Anjos' },
  ];

  it('ignores accents and case and orders by relevance', () => {
    expect(filterItems(items, 'jose').map((f) => f.item.id)).toEqual(['3', '2', '1', '4']);
    expect(filterItems(items, 'jos').at(-1)?.item.id).toBe('4');
    expect(filterItems(items, '', 2)).toHaveLength(2);
    expect(filterItems(items, 'zz')).toEqual([]);
  });

  it('returns ranges over the original label', () => {
    const label = 'Jose\u0301 Núñez';
    const [found] = filterItems([{ id: '1', label }], 'jose');
    expect(label.slice(...found!.ranges[0]!)).toBe('Jose\u0301');
    const [second] = filterItems([{ id: '1', label }], 'nunez');
    expect(label.slice(...second!.ranges[0]!)).toBe('Núñez');
  });
});

describe('mapCaret', () => {
  it('follows the text around the caret', () => {
    expect(mapCaret('hello world', 'hello there world', 3)).toBe(3);
    expect(mapCaret('hello world', '> hello world', 8)).toBe(10);
    expect(mapCaret('abc', 'abcdef', 3)).toBe(6);
    expect(mapCaret('abcdef', 'aXf', 3)).toBe(2);
    expect(mapCaret('abc', '', 1)).toBe(0);
  });
});
