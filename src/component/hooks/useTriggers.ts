/** Keeps the usable triggers and reports the rest (MI-08) without breaking the app. */
import { useEffect, useRef } from 'react';
import { MentionsError } from '../../core/errors';
import { isValidTrigger } from '../../core/trigger-chars';
import type { MentionTrigger } from '../types';

export function useTriggers(
  triggers: readonly MentionTrigger[],
  onError: ((error: MentionsError) => void) | undefined,
) {
  const valid: MentionTrigger[] = [];
  const rejected: string[] = [];
  for (const trigger of triggers) {
    const usable = isValidTrigger(trigger.char) && !valid.some((v) => v.char === trigger.char);
    if (usable) valid.push(trigger);
    else rejected.push(trigger.char);
  }
  const chars = valid.map((trigger) => trigger.char);
  const problem = rejected.length ? JSON.stringify(rejected) : '';
  const reported = useRef('');

  useEffect(() => {
    if (problem && problem !== reported.current) {
      onError?.(
        new MentionsError('INVALID_TRIGGER', `Invalid or repeated mention triggers: ${problem}`),
      );
    }
    reported.current = problem;
  }, [problem, onError]);

  return { triggers: valid, chars };
}
