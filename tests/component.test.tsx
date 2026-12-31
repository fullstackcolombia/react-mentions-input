// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState, StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MentionsInput, type MentionsInputProps, type MentionTrigger } from '../src';
import { box, caretAt, focus, options, press, type } from './harness';

afterEach(cleanup);

const PEOPLE = [
  { id: 'u1', label: 'Ana Ruiz', description: 'Design' },
  { id: 'u2', label: 'Andrés Paz', disabled: true },
  { id: 'u3', label: 'Antonia Gil' },
];
const TRIGGERS: MentionTrigger[] = [
  { char: '@', name: 'People', items: PEOPLE },
  { char: '#', items: [{ id: 't1', label: 'urgent' }] },
];

function mount(props: Partial<MentionsInputProps> = {}) {
  const onChange = vi.fn();
  const view = render(<MentionsInput triggers={TRIGGERS} onChange={onChange} {...props} />);
  focus();
  return { ...view, onChange };
}

describe('<MentionsInput>', () => {
  it('shows stored mentions as text with a highlight per trigger', () => {
    const { container } = mount({
      defaultValue: '@[Ana Ruiz](u1) #[urgent](t1)',
      className: 'mine',
    });
    expect(box().value).toBe('@Ana Ruiz #urgent');
    expect(container.querySelector('.rmi-root.mine')).not.toBeNull();
    const marks = [...container.querySelectorAll('.rmi-mirror mark')];
    expect(marks.map((m) => [m.getAttribute('data-trigger'), m.textContent])).toEqual([
      ['@', '@Ana Ruiz'],
      ['#', '#urgent'],
    ]);
    expect(container.querySelector('.rmi-mirror')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('uses an input when singleLine and flattens line breaks', () => {
    mount({ singleLine: true, defaultValue: 'a\nb' });
    expect(box().tagName).toBe('INPUT');
    expect(box().value).toBe('a b');
  });

  it('lists in a portal and inserts the picked item with a space, in one undo step', () => {
    const onMentionAdd = vi.fn();
    const { onChange, container } = mount({ onMentionAdd });
    type('hi @an');
    const list = screen.getByRole('listbox', { name: 'People' });
    expect(container.contains(list)).toBe(false);
    expect(box().getAttribute('aria-activedescendant')).toContain('-0');
    press('Enter');
    expect(box().value).toBe('hi @Ana Ruiz ');
    expect(box().selectionStart).toBe(13);
    expect(onChange.mock.lastCall![0]).toBe('hi @[Ana Ruiz](u1) ');
    expect(onMentionAdd).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('listbox')).toBeNull();
    press('z', { ctrlKey: true });
    expect(box().value).toBe('hi @an');
    press('z', { ctrlKey: true, shiftKey: true });
    expect(box().value).toBe('hi @Ana Ruiz ');
  });

  it('skips disabled items with arrows and ignores clicks on them', () => {
    mount();
    type('@an');
    press('ArrowDown');
    expect(screen.getByRole('option', { selected: true }).textContent).toBe('Antonia Gil');
    fireEvent.click(screen.getByText('és Paz', { exact: false }));
    expect(box().value).toBe('@an');
    press('Tab');
    expect(box().value).toBe('@Antonia Gil ');
  });

  it('highlights the match and accepts a click without losing the focus', () => {
    mount();
    type('@ruiz');
    expect(document.querySelector('.rmi-popup .rmi-match')!.textContent).toBe('Ruiz');
    const option = screen.getByRole('option');
    expect(fireEvent.mouseDown(option)).toBe(false);
    fireEvent.click(option);
    expect(box().value).toBe('@Ana Ruiz ');
    expect(document.activeElement).toBe(box());
  });

  it('closes on Escape without letting it through, on blur and when the caret leaves', () => {
    const onKeyDown = vi.fn();
    render(
      <div onKeyDown={onKeyDown}>
        <MentionsInput triggers={TRIGGERS} />
      </div>,
    );
    focus();
    type('x @a');
    press('Escape');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onKeyDown.mock.calls.some(([event]) => event.key === 'Escape')).toBe(false);
    type('n');
    expect(screen.queryByRole('listbox')).toBeNull();
    type(' #u');
    expect(screen.queryByRole('listbox')).not.toBeNull();
    caretAt(0);
    expect(screen.queryByRole('listbox')).toBeNull();
    caretAt(box().value.length);
    fireEvent.blur(box());
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('mounts the list inside an open <dialog> or in portalContainer', () => {
    const view = render(
      <dialog open>
        <MentionsInput triggers={TRIGGERS} theme="dark" style={{ ['--rmi-bg' as never]: 'red' }} />
      </dialog>,
    );
    focus();
    type('@');
    const popup = document.querySelector<HTMLElement>('.rmi-popup')!;
    expect(popup.parentElement!.tagName).toBe('DIALOG');
    expect(popup.dataset.rmiTheme).toBe('dark');
    expect(popup.style.getPropertyValue('--rmi-bg')).toBe('red');
    view.unmount();

    const host = document.body.appendChild(document.createElement('div'));
    mount({ portalContainer: host });
    type('@');
    expect(host.querySelector('.rmi-popup')).not.toBeNull();
    host.remove();
  });

  it('uses renderItem and Spanish labels, and closes prose with no match', () => {
    mount({
      locale: 'es',
      triggers: [{ char: '@', items: PEOPLE, renderItem: (item) => <b>{item.id}</b> }],
    });
    type('@ana');
    expect(options()).toEqual(['u1']);
    type('zzz');
    expect(screen.getByRole('status').textContent).toBe('Sin resultados');
    type(' y');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('removes a whole mention as its own undo step', () => {
    const onMentionRemove = vi.fn();
    mount({ defaultValue: 'ab @[Ana Ruiz](u1)', onMentionRemove });
    const erase = (at: number) =>
      fireEvent.change(box(), {
        target: {
          value: box().value.slice(0, at - 1) + box().value.slice(at),
          selectionStart: at - 1,
          selectionEnd: at - 1,
        },
      });
    erase(12);
    expect(box().value).toBe('ab ');
    expect(box().selectionStart).toBe(3);
    expect(onMentionRemove).toHaveBeenCalledTimes(1);
    erase(3);
    press('z', { ctrlKey: true });
    expect(box().value).toBe('ab ');
    press('z', { ctrlKey: true });
    expect(box().value).toBe('ab @Ana Ruiz');
  });

  it('does not open when read only', () => {
    mount({ readOnly: true, defaultValue: '@an' });
    caretAt(3);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('reports invalid or repeated triggers once and keeps working', () => {
    const onError = vi.fn();
    render(
      <StrictMode>
        <MentionsInput
          triggers={[...TRIGGERS, TRIGGERS[0]!, { char: 'a', items: [] }]}
          onError={onError}
        />
      </StrictMode>,
    );
    focus();
    type('@ana');
    expect(options()).toHaveLength(1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.lastCall![0].code).toBe('INVALID_TRIGGER');
  });
});

describe('controlled value', () => {
  it('follows the parent', () => {
    function Parent() {
      const [value, setValue] = useState('');
      return (
        <>
          <MentionsInput triggers={TRIGGERS} value={value} onChange={setValue} />
          <output>{value}</output>
          <button onClick={() => setValue(`> ${value}`)}>quote</button>
          <button onClick={() => setValue('')}>clear</button>
        </>
      );
    }
    render(<Parent />);
    focus();
    type('@ana');
    press('Enter');
    expect(document.querySelector('output')!.textContent).toBe('@[Ana Ruiz](u1) ');
    caretAt(2);
    fireEvent.click(screen.getByText('quote'));
    expect(box().value).toBe('> @Ana Ruiz ');
    expect(box().selectionStart).toBe(4);
    fireEvent.click(screen.getByText('clear'));
    expect(box().value).toBe('');
  });

  it('goes back to value when the parent ignores an edit', () => {
    const { onChange } = mount({ value: 'fixed @[Ana Ruiz](u1)' });
    caretAt(5);
    type('!');
    expect(onChange).toHaveBeenCalledWith('fixed! @[Ana Ruiz](u1)', expect.anything());
    expect(box().value).toBe('fixed @Ana Ruiz');
    expect(box().selectionStart).toBe(5);
  });

  it('accepts a value that would be serialized differently', () => {
    mount({ value: '@[Ana (x)](u1) @[' });
    expect(box().value).toBe('@Ana (x) @[');
  });
});
