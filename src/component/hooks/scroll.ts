/**
 * Scroll of the box and its mirror (MI-05).
 *
 * The mirror content is translated instead of scrolled: a block and a text box do not have the same
 * scrollable width, and translating follows the box exactly.
 */
import type { TextBoxElement } from '../types';

const px = (value: string) => Number.parseFloat(value) || 0;

export function syncScroll(box: TextBoxElement, mirror: HTMLElement) {
  const content = mirror.firstElementChild as HTMLElement | null;
  if (content) content.style.transform = `translate(${-box.scrollLeft}px, ${-box.scrollTop}px)`;
}

/** Where the text of the box is visible, in viewport coordinates. */
function contentArea(box: TextBoxElement) {
  const rect = box.getBoundingClientRect();
  const style = getComputedStyle(box);
  return {
    left: rect.left + px(style.borderLeftWidth) + px(style.paddingLeft),
    right: rect.right - px(style.borderRightWidth) - px(style.paddingRight),
    top: rect.top + px(style.borderTopWidth) + px(style.paddingTop),
    bottom: rect.bottom - px(style.borderBottomWidth) - px(style.paddingBottom),
  };
}

/** The character at `offset` of the mirror, which may be split across several text nodes. */
function characterAt(mirror: HTMLElement, offset: number): Range | null {
  const walker = mirror.ownerDocument.createTreeWalker(mirror, 4 /* NodeFilter.SHOW_TEXT */);
  let left = offset;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (left < node.length) {
      const range = mirror.ownerDocument.createRange();
      range.setStart(node, left);
      range.setEnd(node, left + 1);
      return range;
    }
    left -= node.length;
  }
  return null;
}

/**
 * Scrolls the box so the caret is visible. Browsers only do it for what the user types, not when
 * the text or the selection are set from code.
 */
export function revealCaret(box: TextBoxElement, mirror: HTMLElement, caret: number) {
  syncScroll(box, mirror);
  const rect = characterAt(mirror, caret)?.getBoundingClientRect?.();
  if (!rect) return;
  const area = contentArea(box);
  if (rect.left > area.right) box.scrollLeft += rect.left - area.right + 1;
  else if (rect.left < area.left) box.scrollLeft -= area.left - rect.left;
  if (rect.bottom > area.bottom) box.scrollTop += rect.bottom - area.bottom;
  else if (rect.top < area.top) box.scrollTop -= area.top - rect.top;
  syncScroll(box, mirror);
}
