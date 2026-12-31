// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MentionsInput,
  type MentionsInputHandle,
  type MentionsInputProps,
  type MentionTrigger,
} from '../src';
import { box, caretAt, focus, options, press, type, wait } from './harness';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ana = { id: '1', label: 'Ana' };

function mount(trigger: Partial<MentionTrigger> = {}, props: Partial<MentionsInputProps> = {}) {
  const onSubmit = vi.fn();
  const ref = createRef<MentionsInputHandle>();
  render(
    <MentionsInput
      ref={ref}
      triggers={[{ char: '@', items: [ana], ...trigger }]}
      onSubmit={onSubmit}
      {...props}
    />,
  );
  focus();
  return { onSubmit, handle: () => ref.current! };
}

const shown = () => document.querySelector('.rmi-popup .rmi-status')?.textContent;
const spoken = () => [...document.querySelectorAll('.rmi-sr')].map((r) => r.textContent);

describe('Enter while the list loads', () => {
  it('neither sends nor breaks the line, and Escape gets out of a stuck loader', () => {
    const { onSubmit } = mount({ items: () => new Promise(() => {}) });
    type('@an');
    expect(press('Enter')).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    press('Escape');
    press('Enter');
    expect(onSubmit).toHaveBeenCalledWith('@an', expect.anything());
  });

  it.each([
    ['an error', () => Promise.reject(new Error('x'))],
    ['no results', () => Promise.resolve([])],
  ])('sends as usual with %s', async (_name, items) => {
    const { onSubmit } = mount({ items }, { onError: () => {} });
    type('@an');
    await wait();
    // With an error the only option is "Retry", which Enter picks.
    if (screen.queryByRole('option')) press('Escape');
    press('Enter');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('failed creation', () => {
  it('says so until the query changes or it is retried', async () => {
    const onCreate = vi.fn(() => Promise.reject(new Error('no')));
    mount({ items: [], onCreate }, { locale: 'es', onError: () => {} });
    type('@zed');
    press('Enter');
    await wait();
    expect(shown()).toBe('No se pudo crear «zed»');
    expect(spoken()[0]).toBe('No se pudo crear «zed»');
    expect(options()).toEqual(['Crear «zed»']);
    press('Enter');
    expect(shown()).toBe('Creando…');
    await wait();
    type('a');
    expect(shown()).toBeUndefined();
    type('b');
    expect(shown()).toBeUndefined();
  });
});

describe('a trigger right after a mention', () => {
  it('opens the list, unlike one inside an address', () => {
    mount({}, { defaultValue: '@[Bo](2)' });
    caretAt(3);
    type('@an');
    expect(options()).toEqual(['Ana']);
    press('Enter');
    expect(box().value).toBe('@Bo@Ana ');
    type('mail@an');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('a mention over maxLength', () => {
  it('says why nothing happened, for a moment', async () => {
    const { handle } = mount({}, { maxLength: 3 });
    type('@a');
    press('Enter');
    const message = 'No room for @Ana: 3 characters at most';
    expect(box().value).toBe('@a');
    expect(document.querySelector('.rmi-notice')!.textContent).toBe(message);
    expect(spoken()[1]).toBe(message);
    await wait(4000);
    expect(document.querySelector('.rmi-notice')).toBeNull();
    act(() => handle().insertMention('@', ana));
    expect(document.querySelector('.rmi-notice')!.textContent).toBe(message);
  });
});
