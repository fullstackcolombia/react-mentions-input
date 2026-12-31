/**
 * Runs the loader of a trigger (MI-07): debounced, one `AbortController` per query, and results of
 * an aborted query are dropped even if the loader ignores the signal.
 */
import { useEffect, useState } from 'react';
import { MentionsError } from '../../core/errors';
import type { MentionItem } from '../../core/types';
import type { MentionTrigger } from '../types';

export interface Loaded {
  status: 'loading' | 'done' | 'error';
  /** While loading, the previous results of the same trigger. */
  items: MentionItem[];
}

interface Result extends Loaded {
  key: string;
  char: string;
}

const DEFAULT_DEBOUNCE_MS = 200;

/**
 * @param char Trigger being typed, or `null` when nothing has to be loaded.
 * @returns The state of the request and a function that repeats a failed one.
 */
export function useAsyncItems(
  char: string | null,
  query: string,
  triggersRef: { readonly current: MentionTrigger[] },
  onErrorRef: { readonly current: ((error: MentionsError) => void) | undefined },
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = JSON.stringify([char, query, attempt]);

  useEffect(() => {
    if (char === null) return;
    const trigger = triggersRef.current.find((candidate) => candidate.char === char);
    const load = trigger?.items;
    if (typeof load !== 'function') return;
    const controller = new AbortController();
    const { signal } = controller;
    const run = async () => {
      try {
        const items = await load(query, { signal });
        if (!signal.aborted) setResult({ key, char, status: 'done', items });
      } catch (cause) {
        if (signal.aborted || (cause as Error | null)?.name === 'AbortError') return;
        setResult({ key, char, status: 'error', items: [] });
        onErrorRef.current?.(
          new MentionsError('LOAD_FAILED', 'Could not load the suggestions', cause),
        );
      }
    };
    const timer = setTimeout(run, trigger?.debounceMs ?? DEFAULT_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [char, query, key, triggersRef, onErrorRef]);

  // Results are only reused while the same list stays open.
  if (char === null && result) setResult(null);

  const loaded: Loaded =
    result?.key === key
      ? result
      : { status: 'loading', items: result?.char === char ? result.items : [] };

  return { ...loaded, retry: () => setAttempt((count) => count + 1) };
}
