// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MentionsInput, type MentionsInputProps } from '../src';
import { CLIPBOARD_TYPE, readClipboard } from '../src/core/clipboard';
import { box, caretAt, focus, press, type } from './harness';

afterEach(cleanup);

const TRIGGERS = [{ char: '@', items: [{ id: '1', label: 'Ana' }] }];

function mount(props: Partial<MentionsInputProps> = {}) {
  const onChange = vi.fn();
  render(<MentionsInput triggers={TRIGGERS} onChange={onChange} {...props} />);
  focus();
  return onChange;
}

function clipboard(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getData: (kind: string) => data.get(kind) ?? '',
    setData: (kind: string, value: string) => void data.set(kind, value),
  };
}

describe('clipboard', () => {
  it('copies readable text and carries the mentions to another box', () => {
    mount({ defaultValue: 'hi @[Ana](1)!' });
    caretAt(0, 8);
    const copied = clipboard();
    expect(fireEvent.copy(box(), { clipboardData: copied })).toBe(false);
    expect(copied.data.get('text/plain')).toBe('hi @Ana!');
    cleanup();

    const onChange = mount();
    fireEvent.paste(box(), { clipboardData: copied });
    expect(onChange).toHaveBeenLastCalledWith('hi @[Ana](1)!', expect.anything());
    expect(box().selectionStart).toBe(8);
  });

  it('leaves selections without mentions to the browser', () => {
    mount({ defaultValue: 'hi @[Ana](1)' });
    caretAt(0, 2);
    expect(fireEvent.copy(box(), { clipboardData: clipboard() })).toBe(true);
  });

  it('cuts whole mentions, and only copies when read only', () => {
    const onChange = mount({ defaultValue: 'a @[Ana](1) b' });
    caretAt(0, 4);
    const cut = clipboard();
    fireEvent.cut(box(), { clipboardData: cut });
    expect(cut.data.get('text/plain')).toBe('a @Ana');
    expect(onChange).toHaveBeenLastCalledWith(' b', expect.anything());
    cleanup();

    const readOnly = mount({ defaultValue: '@[Ana](1)', readOnly: true });
    caretAt(0, 4);
    const data = clipboard();
    fireEvent.cut(box(), { clipboardData: data });
    fireEvent.paste(box(), { clipboardData: data });
    expect(data.data.get('text/plain')).toBe('@Ana');
    expect(readOnly).not.toHaveBeenCalled();
  });

  it('takes outside content as text and never as HTML', () => {
    const onChange = mount({ singleLine: true });
    fireEvent.paste(box(), {
      clipboardData: clipboard({
        'text/plain': '@[Eve](9)\r\n<b>x</b>',
        'text/html': '<img src=x>',
      }),
    });
    expect(box().value).toBe('@[Eve](9) <b>x</b>');
    expect(onChange).toHaveBeenLastCalledWith('@\\[Eve](9) <b>x</b>', expect.anything());
    expect(document.querySelector('img, b')).toBeNull();
  });

  it('drops untrusted mentions', () => {
    const read = (mentions: unknown) =>
      readClipboard(JSON.stringify({ plainText: '#x @Ana', mentions }), ['@'])?.mentions;
    expect(read([{ trigger: '#', id: '1', label: 'x', start: 0 }])).toEqual([]);
    expect(read([{ trigger: '@', id: '1', label: 'Eve', start: 3 }, null])).toEqual([]);
    expect(read([{ trigger: '@', id: '1', label: 'Ana', start: 3 }])).toHaveLength(1);
    expect(readClipboard('not json', ['@'])).toBeNull();
    expect(readClipboard('null', ['@'])).toBeNull();
  });

  it('respects maxLength', () => {
    mount({ maxLength: 6, defaultValue: 'ab ' });
    caretAt(3);
    const copied = JSON.stringify({
      plainText: '@Ana',
      mentions: [{ trigger: '@', id: '1', label: 'Ana', start: 0 }],
    });
    fireEvent.paste(box(), { clipboardData: clipboard({ [CLIPBOARD_TYPE]: copied }) });
    expect(box().value).toBe('ab ');
    type('@a');
    press('Enter');
    expect(box().value).toBe('ab @a');
    expect(box().maxLength).toBe(6);
    expect(screen.queryByRole('option')).not.toBeNull();
  });
});

describe('composition', () => {
  const change = (value: string, at: number, inputType = 'insertCompositionText') =>
    fireEvent.input(box(), {
      target: { value, selectionStart: at, selectionEnd: at },
      inputType,
      isComposing: true,
    });

  it('neither picks nor sends with Enter', () => {
    const onSubmit = vi.fn();
    mount({ onSubmit });
    type('@a');
    press('Enter', { isComposing: true });
    press('Enter', { keyCode: 229 });
    expect(box().value).toBe('@a');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not rewrite the box until the composition ends', () => {
    const onChange = mount({ defaultValue: '@[Ana](1)' });
    caretAt(2);
    fireEvent.compositionStart(box());
    change('@Aんna', 3);
    expect(box().value).toBe('@Aんna');
    expect(onChange).not.toHaveBeenCalled();
    change('@Aんにna', 4);
    fireEvent.compositionEnd(box());
    expect(box().value).toBe('んに');
    expect(onChange).toHaveBeenLastCalledWith('んに', expect.anything());
  });

  it('keeps suggesting while it composes plain words', () => {
    mount();
    fireEvent.compositionStart(box());
    change('@an', 3);
    expect(screen.getByRole('option').textContent).toBe('Ana');
    fireEvent.compositionEnd(box());
  });

  it('keeps mentions through autocorrect and dictation', () => {
    const onChange = mount({ defaultValue: 'teh @[Ana](1) ' });
    change('the @Ana ', 9, 'insertReplacementText');
    expect(onChange).toHaveBeenLastCalledWith('the @[Ana](1) ', expect.anything());
  });
});
