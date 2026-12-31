/**
 * Keeps the box as tall as its text and the mirror exactly over it (MI-05): same usable width (a
 * visible scrollbar narrows it) and same scroll position.
 */
import { useLayoutEffect, type RefObject } from 'react';
import type { TextBoxElement } from '../types';
import { syncScroll } from './scroll';

const px = (value: string) => Number.parseFloat(value) || 0;

function resize(box: HTMLTextAreaElement, minRows: number, maxRows: number) {
  const style = getComputedStyle(box);
  const line = px(style.lineHeight) || 24;
  const border = px(style.borderTopWidth) + px(style.borderBottomWidth);
  const extra = px(style.paddingTop) + px(style.paddingBottom) + border;
  box.style.height = 'auto';
  const wanted = box.scrollHeight + border;
  const max = line * Math.max(minRows, maxRows) + extra;
  box.style.height = `${Math.min(Math.max(wanted, line * minRows + extra), max)}px`;
  box.style.overflowY = wanted > max ? 'auto' : 'hidden';
}

function align(box: TextBoxElement, mirror: HTMLElement) {
  const style = getComputedStyle(box);
  const left = px(style.borderLeftWidth);
  const right = px(style.borderRightWidth);
  if (box instanceof HTMLTextAreaElement) {
    // A visible scrollbar narrows the text.
    if (box.clientWidth) mirror.style.width = `${box.clientWidth + left + right}px`;
  } else {
    // An input clips its text at the content box (and its `clientWidth` leaves the padding out).
    mirror.style.clipPath = `inset(0 ${right + px(style.paddingRight)}px 0 ${left + px(style.paddingLeft)}px)`;
  }
  syncScroll(box, mirror);
}

export function useBoxLayout(
  boxRef: RefObject<TextBoxElement | null>,
  mirrorRef: RefObject<HTMLElement | null>,
  minRows: number,
  maxRows: number,
) {
  useLayoutEffect(() => {
    const box = boxRef.current;
    const mirror = mirrorRef.current;
    if (!box || !mirror) return;
    const sync = () => align(box, mirror);
    const fit = () => {
      if (box instanceof HTMLTextAreaElement) resize(box, minRows, maxRows);
      sync();
    };
    fit();

    // An input scrolls with the caret without always firing `scroll`.
    const events = ['scroll', 'keyup', 'pointerup', 'focus', 'blur'];
    events.forEach((name) => box.addEventListener(name, sync));
    const doc = box.ownerDocument;
    doc.addEventListener('selectionchange', sync);

    let width = box.offsetWidth;
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            // Only width changes: reacting to the height set here would loop.
            if (box.offsetWidth === width) return sync();
            width = box.offsetWidth;
            fit();
          });
    observer?.observe(box);
    return () => {
      events.forEach((name) => box.removeEventListener(name, sync));
      doc.removeEventListener('selectionchange', sync);
      observer?.disconnect();
    };
  });
}
