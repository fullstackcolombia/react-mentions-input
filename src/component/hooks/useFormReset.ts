/** Brings the box back to `defaultValue` when its form is reset (MI-11). */
import { useEffect, type RefObject } from 'react';
import type { TextBoxElement } from '../types';
import { useLatest } from './useLatest';

export function useFormReset(boxRef: RefObject<TextBoxElement | null>, reset: () => void) {
  const latest = useLatest(reset);
  useEffect(() => {
    const doc = boxRef.current?.ownerDocument;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onReset = (event: Event) => {
      if (event.target !== boxRef.current?.form) return;
      // The event comes before the reset, and may still be cancelled.
      timer = setTimeout(() => !event.defaultPrevented && latest.current());
    };
    doc?.addEventListener('reset', onReset, true);
    return () => {
      clearTimeout(timer);
      doc?.removeEventListener('reset', onReset, true);
    };
  }, [boxRef, latest]);
}
