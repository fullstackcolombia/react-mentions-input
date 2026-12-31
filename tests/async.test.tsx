// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MentionsInput, type MentionsInputProps, type MentionTrigger } from '../src';
import { box, focus, options, press, type, wait } from './harness';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const item = (label: string) => ({ id: label, label });

function mount(trigger: Partial<MentionTrigger>, props: Partial<MentionsInputProps> = {}) {
  const onError = vi.fn();
  const view = render(
    <StrictMode>
      <MentionsInput
        triggers={[{ char: '@', items: [], ...trigger }]}
        onError={onError}
        {...props}
      />
    </StrictMode>,
  );
  focus();
  return { ...view, onError };
}

const after = <T,>(ms: number, value: T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

describe('loading', () => {
  it('debounces and never lets a slow old answer replace a new one', async () => {
    const signals: AbortSignal[] = [];
    const items = vi.fn((query: string, { signal }: { signal: AbortSignal }) => {
      signals.push(signal);
      // Ignores the signal on purpose.
      return after(query === 'a' ? 1000 : 10, [item(`for ${query}`)]);
    });
    mount({ items });
    type('@a');
    expect(screen.getByRole('status').textContent).toBe('Loading…');
    await wait();
    type('b');
    await wait();
    await wait(2000);
    expect(items.mock.calls.map(([query]) => query)).toEqual(['a', 'ab']);
    expect(signals[0]!.aborted).toBe(true);
    expect(options()).toEqual(['for ab']);
  });

  it('respects minChars and shows no results', async () => {
    const items = vi.fn(async () => []);
    mount({ items, minChars: 2, debounceMs: 50 });
    type('@a');
    expect(screen.queryByRole('listbox')).toBeNull();
    type('b');
    await wait(50);
    expect(screen.getByRole('status').textContent).toBe('No results');
  });

  it('offers a retry after an error and reports it', async () => {
    const items = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue([item('Ana')]);
    const { onError } = mount({ items });
    type('@');
    await wait();
    expect(onError.mock.lastCall![0]).toMatchObject({ code: 'LOAD_FAILED' });
    expect(options()).toEqual(['Retry']);
    press('Enter');
    await wait();
    expect(options()).toEqual(['Ana']);
  });

  it('keeps quiet on AbortError', async () => {
    const error = Object.assign(new Error('stop'), { name: 'AbortError' });
    const { onError } = mount({ items: () => Promise.reject(error) });
    type('@');
    await wait();
    expect(onError).not.toHaveBeenCalled();
  });

  it('leaves nothing behind on unmount', async () => {
    let signal: AbortSignal | undefined;
    const { unmount, onError } = mount({
      items: (_query, ctx) => {
        signal = ctx.signal;
        return after(100, []).then(() => Promise.reject(new Error('late')));
      },
    });
    type('@');
    await wait();
    unmount();
    await wait(500);
    expect(signal!.aborted).toBe(true);
    expect(onError).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not reload when inline triggers get a new identity', async () => {
    const load = vi.fn<(query: string) => Promise<{ id: string; label: string }[]>>(async () => [
      item('Ana'),
    ]);
    function Parent() {
      const [renders, setRenders] = useState(0);
      return (
        <>
          <button onMouseDown={(e) => e.preventDefault()} onClick={() => setRenders(renders + 1)}>
            again
          </button>
          <MentionsInput triggers={[{ char: '@', items: (query) => load(query) }]} />
        </>
      );
    }
    render(<Parent />);
    focus();
    type('@');
    fireEvent.click(screen.getByText('again'));
    await wait();
    fireEvent.click(screen.getByText('again'));
    await wait(1000);
    expect(load).toHaveBeenCalledTimes(1);
    expect(options()).toEqual(['Ana']);
  });
});

describe('creating', () => {
  const tags = (onCreate: MentionTrigger['onCreate']) => ({
    char: '#',
    items: [item('urgent')],
    onCreate,
  });

  it('offers it only without an exact match and inserts the new item', async () => {
    mount(tags((query) => after(100, item(query))));
    type('#URGENT');
    expect(options()).toEqual(['urgent']);
    type('x');
    expect(options()).toEqual(['Create "URGENTx"']);
    press('Enter');
    expect(screen.getByRole('status').textContent).toBe('Creating…');
    await wait(100);
    expect(box().value).toBe('#URGENTx ');
    expect(document.querySelector('.rmi-mention')!.getAttribute('data-trigger')).toBe('#');
  });

  it('keeps the text and reports a failure', async () => {
    const { onError } = mount(tags(() => Promise.reject(new Error('no'))));
    type('#new');
    press('Enter');
    await wait();
    expect(box().value).toBe('#new');
    expect(onError.mock.lastCall![0]).toMatchObject({ code: 'CREATE_FAILED' });
    expect(options()).toEqual(['Create "new"']);
  });

  it('does not insert if the query was extended meanwhile', async () => {
    mount(tags((query) => after(100, item(query))));
    type('#new');
    press('Enter');
    type('er');
    await wait(100);
    expect(box().value).toBe('#newer');
    expect(document.querySelector('.rmi-mention')).toBeNull();
  });

  it('inserts in place and leaves the caret where the user went on writing', async () => {
    mount({ ...tags((query) => after(100, item(`${query}!`))), allowSpaces: false });
    type('#new');
    press('Enter');
    type(' and more');
    await wait(100);
    expect(box().value).toBe('#new! and more');
    expect(box().selectionStart).toBe(14);
  });
});
