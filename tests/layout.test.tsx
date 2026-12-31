// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MentionsInput } from '../src';
import { box, focus, press, type } from './harness';

// jsdom has no layout: the rectangles are faked and only the arithmetic is checked.
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete (Range.prototype as Partial<Range>).getBoundingClientRect;
});

const TRIGGERS = [{ char: '@', items: [{ id: '1', label: 'Ana' }] }];

describe('layout', () => {
  it('anchors the list to the trigger character, which wraps with its word', () => {
    render(<MentionsInput triggers={TRIGGERS} />);
    focus();
    type('hi @an');
    expect(document.querySelector('[data-rmi-anchor]')!.textContent).toBe('@');
    expect(document.querySelector('.rmi-mirror-content')!.textContent).toBe('hi @an\u200b');
  });

  it('scrolls to the caret after inserting from code', () => {
    render(<MentionsInput triggers={TRIGGERS} singleLine />);
    focus();
    type('@a');
    let scrollLeft = 0;
    Object.defineProperty(box(), 'scrollLeft', {
      get: () => scrollLeft,
      set: (value: number) => void (scrollLeft = value),
    });
    vi.spyOn(box(), 'getBoundingClientRect').mockReturnValue({ left: 0, right: 300 } as DOMRect);
    Range.prototype.getBoundingClientRect = () => ({ left: 500, top: 0, bottom: 0 }) as DOMRect;
    press('Enter');
    expect(scrollLeft).toBe(201);
    const content = document.querySelector<HTMLElement>('.rmi-mirror-content')!;
    expect(content.style.transform).toBe('translate(-201px, 0px)');
  });
});
