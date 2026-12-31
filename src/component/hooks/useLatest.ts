import { useLayoutEffect, useRef } from 'react';

/**
 * The last rendered value, readable from effects and async callbacks without making them depend on
 * it. This is what lets `triggers` be written inline without restarting requests.
 */
export function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
