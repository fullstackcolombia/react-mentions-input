/** Drives the text box the way a browser reports typing. */
import { act, fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';
import type { TextBoxElement } from '../src/component/types';

export const box = () => document.querySelector<TextBoxElement>('.rmi-box')!;

export function focus() {
  act(() => box().focus());
}

export function caretAt(start: number, end = start) {
  // React holds back `onSelect` while it believes a mouse button is down.
  fireEvent.mouseUp(box());
  box().setSelectionRange(start, end);
  fireEvent.keyUp(box(), { key: 'ArrowLeft' });
  fireEvent.keyDown(box(), { key: 'ArrowLeft' });
}

/** Replaces the selection with `text`. */
export function type(text: string) {
  const element = box();
  const start = element.selectionStart!;
  const next = element.value.slice(0, start) + text + element.value.slice(element.selectionEnd!);
  fireEvent.change(element, {
    target: { value: next, selectionStart: start + text.length, selectionEnd: start + text.length },
  });
}

export const press = (key: string, options: object = {}) =>
  fireEvent.keyDown(box(), { key, ...options });

export const options = () => screen.queryAllByRole('option').map((option) => option.textContent);

/** Advances fake timers and lets pending promises settle. */
export const wait = (ms = 200) => act(() => vi.advanceTimersByTimeAsync(ms));
