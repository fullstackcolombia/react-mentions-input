// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MentionsInput,
  MentionsText,
  type MentionsInputHandle,
  type MentionsInputProps,
} from '../src';
import { box, caretAt, focus, press, type } from './harness';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const TRIGGERS = [{ char: '@', name: 'People', items: [{ id: '1', label: 'Ana' }] }];

function mount(props: Partial<MentionsInputProps> = {}) {
  const ref = createRef<MentionsInputHandle>();
  const view = render(
    <StrictMode>
      <MentionsInput ref={ref} triggers={TRIGGERS} {...props} />
    </StrictMode>,
  );
  return { ...view, handle: () => ref.current! };
}

const announced = () =>
  [...document.querySelectorAll('.rmi-sr')].map((region) => region.textContent);

describe('ref', () => {
  it('reads, inserts, clears and opens suggestions', () => {
    const onMentionAdd = vi.fn();
    const { handle } = mount({ defaultValue: 'hi', onMentionAdd });
    expect(handle().element).toBe(box());
    act(() => handle().insertMention('@', { id: '2', label: 'Bo' }));
    expect(handle().getValue()).toBe('hi @[Bo](2) ');
    expect(handle().getPlainText()).toBe('hi @Bo ');
    expect(handle().getMentions()).toHaveLength(1);
    expect(onMentionAdd).toHaveBeenCalledTimes(1);
    act(() => handle().insertText('x\ny'));
    expect(box().value).toBe('hi @Bo x\ny');
    act(() => handle().openSuggestions('@'));
    expect(box().value).toBe('hi @Bo x\ny @');
    expect(document.activeElement).toBe(box());
    expect(screen.getByRole('listbox', { name: 'People' })).not.toBeNull();
    press('Escape');
    act(() => handle().openSuggestions('@'));
    expect(screen.queryByRole('listbox')).not.toBeNull();
    expect(box().value).toBe('hi @Bo x\ny @');
    act(() => handle().clear());
    expect(box().value).toBe('');
    act(() => handle().blur());
    expect(document.activeElement).not.toBe(box());
  });

  it('changes nothing when disabled or read only', () => {
    const { handle } = mount({ readOnly: true, defaultValue: '@a' });
    act(() => {
      handle().insertText('x');
      handle().insertMention('@', { id: '2', label: 'Bo' });
      handle().openSuggestions('@');
    });
    expect(box().value).toBe('@a');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('keys', () => {
  it('sends with Enter and keeps Shift+Enter for the line break', () => {
    const onSubmit = vi.fn();
    mount({ onSubmit });
    focus();
    type('@a');
    press('Enter');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(press('Enter', { shiftKey: true })).toBe(true);
    expect(press('Enter')).toBe(false);
    expect(onSubmit).toHaveBeenCalledWith('@[Ana](1) ', expect.anything());
  });

  it('lets through every key it does not use', () => {
    const onKeyDown = vi.fn();
    render(
      <div onKeyDown={onKeyDown}>
        <MentionsInput triggers={TRIGGERS} />
      </div>,
    );
    focus();
    for (const key of ['Enter', 'Escape', 'Tab']) expect(press(key)).toBe(true);
    type('@a');
    for (const key of ['Home', 'End', 'ArrowLeft', 'ArrowRight']) expect(press(key)).toBe(true);
    expect(press('ArrowDown', { shiftKey: true })).toBe(true);
    expect(onKeyDown).toHaveBeenCalled();
  });

  it('announces results and mentions added, removed and restored', () => {
    const onMentionAdd = vi.fn();
    const onMentionRemove = vi.fn();
    mount({ onMentionAdd, onMentionRemove, locale: 'es' });
    focus();
    type('@a');
    expect(announced()).toEqual(['1 sugerencia', '']);
    expect(box().getAttribute('aria-controls')).toBe(screen.getByRole('listbox').id);
    press('Enter');
    expect(announced()).toEqual(['', '@Ana agregada']);
    press('z', { ctrlKey: true });
    expect(announced()[1]).toBe('@Ana eliminada');
    expect(onMentionRemove).toHaveBeenCalledTimes(1);
    press('y', { ctrlKey: true });
    expect(onMentionAdd).toHaveBeenCalledTimes(2);
  });

  it('does not report mentions when the parent changes the value', () => {
    const onMentionAdd = vi.fn();
    const view = render(<MentionsInput triggers={TRIGGERS} value="" onMentionAdd={onMentionAdd} />);
    view.rerender(
      <MentionsInput triggers={TRIGGERS} value="@[Ana](1)" onMentionAdd={onMentionAdd} />,
    );
    expect(box().value).toBe('@Ana');
    expect(onMentionAdd).not.toHaveBeenCalled();
  });
});

describe('forms', () => {
  it('submits the markup, validates and resets', async () => {
    vi.useFakeTimers();
    const view = render(
      <form>
        <MentionsInput triggers={TRIGGERS} name="comment" required defaultValue="@[Ana](1)" />
        <button type="reset">reset</button>
      </form>,
    );
    const form = view.container.querySelector('form')!;
    const sent = () => new FormData(form).get('comment');
    focus();
    expect(sent()).toBe('@[Ana](1)');
    caretAt(0, 4);
    type('');
    expect(sent()).toBe('');
    expect(form.checkValidity()).toBe(false);
    type('other');
    fireEvent.click(screen.getByText('reset'));
    await act(() => vi.runAllTimersAsync());
    expect(box().value).toBe('@Ana');
    expect(sent()).toBe('@[Ana](1)');
  });

  it('asks a controlled parent for defaultValue on reset', async () => {
    vi.useFakeTimers();
    function Parent() {
      const [value, setValue] = useState('typed');
      return (
        <form>
          <MentionsInput triggers={TRIGGERS} value={value} onChange={setValue} />
          <button type="reset">reset</button>
        </form>
      );
    }
    render(<Parent />);
    fireEvent.click(screen.getByText('reset'));
    await act(() => vi.runAllTimersAsync());
    expect(box().value).toBe('');
  });
});

describe('<MentionsText>', () => {
  it('highlights mentions and shows everything as text', () => {
    const { container } = render(
      <MentionsText value={'@[<script>x</script>](1) <i> #[t](2)'} theme="dark" />,
    );
    expect(container.textContent).toBe('@<script>x</script> <i> #t');
    expect(container.querySelector('script, i')).toBeNull();
    expect(container.querySelectorAll('.rmi-mention')).toHaveLength(2);
  });

  it('accepts its own rendering and triggers', () => {
    const { container } = render(
      <MentionsText
        value="@[Ana](1) #[t](2)"
        triggers={['@']}
        renderMention={(mention) => <a href={`/u/${mention.id}`}>{mention.label}</a>}
      />,
    );
    expect(container.querySelector('a')!.getAttribute('href')).toBe('/u/1');
    expect(container.textContent).toBe('Ana #[t](2)');
  });
});
