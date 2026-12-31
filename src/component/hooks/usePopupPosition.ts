/**
 * Places the list next to the trigger (MI-06): below it, or above when it does not fit, inside the
 * viewport, following the scroll of any ancestor.
 */
import { useLayoutEffect, type RefObject } from 'react';
import type { TextBoxElement } from '../types';
import { syncScroll } from './scroll';

const GAP = 4;
const MARGIN = 8;

function place(popup: HTMLElement, mirror: HTMLElement, box: TextBoxElement) {
  // This can run before the mirror has caught up with a scroll of the box.
  syncScroll(box, mirror);
  const anchor = mirror.querySelector('[data-rmi-anchor]') ?? box;
  const rect = anchor.getBoundingClientRect();
  const field = box.getBoundingClientRect();
  // A trigger scrolled out of the box anchors to its nearest edge.
  const top = Math.min(Math.max(rect.top, field.top), field.bottom);
  const bottom = Math.min(Math.max(rect.bottom, field.top), field.bottom);

  const view = popup.ownerDocument.defaultView!;
  const width = popup.ownerDocument.documentElement.clientWidth || view.innerWidth;
  const height = view.visualViewport?.height ?? view.innerHeight;
  popup.style.maxHeight = '';
  popup.style.left = '0px';
  popup.style.top = '0px';
  // A transformed ancestor (some modals) moves the origin of fixed elements.
  const origin = popup.getBoundingClientRect();
  const size = { width: popup.offsetWidth, height: popup.offsetHeight };

  const below = height - bottom - GAP - MARGIN;
  const above = top - GAP - MARGIN;
  const flip = size.height > below && above > below;
  const room = Math.max(flip ? above : below, 0);
  if (size.height > room) popup.style.maxHeight = `${room}px`;
  const y = flip ? top - GAP - Math.min(size.height, room) : bottom + GAP;
  const x = Math.max(MARGIN, Math.min(rect.left, width - size.width - MARGIN));
  popup.style.left = `${x - origin.left}px`;
  popup.style.top = `${y - origin.top}px`;
}

export function usePopupPosition(
  popupRef: RefObject<HTMLElement | null>,
  mirrorRef: RefObject<HTMLElement | null>,
  boxRef: RefObject<TextBoxElement | null>,
  /** Where the popup is mounted, so it is placed as soon as it exists. */
  target: Element | null,
) {
  useLayoutEffect(() => {
    const popup = popupRef.current;
    const mirror = mirrorRef.current;
    const box = boxRef.current;
    if (!popup || !mirror || !box || !target) return;
    const update = () => place(popup, mirror, box);
    update();
    const view = box.ownerDocument.defaultView!;
    const viewport = view.visualViewport;
    // Capture: scroll events of inner containers do not bubble.
    view.addEventListener('scroll', update, true);
    view.addEventListener('resize', update);
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    return () => {
      view.removeEventListener('scroll', update, true);
      view.removeEventListener('resize', update);
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
    };
  });
}
