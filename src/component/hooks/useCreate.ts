/**
 * The "Create" option (MI-08). Creating takes time and the user may keep writing, so the mention is
 * only inserted if the trigger and its query are still where they were and were not extended.
 * Otherwise, and on failure, the text is left as it is.
 */
import { useEffect, useRef, useState } from 'react';
import { insertMention } from '../../core/edit';
import { MentionsError } from '../../core/errors';
import type { ActiveTrigger } from '../../core/detect';
import type { MentionsInputProps, MentionTrigger } from '../types';
import { useLatest } from './useLatest';
import type { MentionsState } from './useMentionsState';

export function useCreate(
  state: MentionsState,
  onErrorRef: { readonly current: MentionsInputProps['onError'] },
  maxLength: number | undefined,
  onTooLong: (mention: string) => void,
) {
  const [pending, setPending] = useState<ActiveTrigger | null>(null);
  const [failed, setFailed] = useState<ActiveTrigger | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  const latest = useLatest(state);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const create = async (trigger: MentionTrigger, active: ActiveTrigger) => {
    if (busy.current || !trigger.onCreate) return;
    busy.current = true;
    setPending(active);
    setFailed(null);
    try {
      const item = await trigger.onCreate(active.query.trim());
      if (!item?.id || !item.label) throw new Error('The created item needs an id and a label');
      if (!mounted.current) return;
      const { model, selection } = latest.current.getPresent();
      const { start, end } = active;
      const untouched =
        model.plainText.slice(start, end) === active.trigger + active.query &&
        /^(\s|$)/.test(model.plainText.slice(end)) &&
        !model.mentions.some((m) => m.start < end && m.end > start);
      if (!untouched) return;
      const result = insertMention(model, active, active.trigger, item, maxLength);
      if (!result) return onTooLong(active.trigger + item.label);
      // Someone already writing further on keeps their place.
      if (selection.start > end) {
        const delta = result.model.plainText.length - model.plainText.length;
        result.selection = { start: selection.start + delta, end: selection.end + delta };
      }
      latest.current.commit(result, 'mention', selection);
    } catch (cause) {
      if (mounted.current) {
        setFailed(active);
        onErrorRef.current?.(
          new MentionsError('CREATE_FAILED', 'Could not create the item', cause),
        );
      }
    } finally {
      busy.current = false;
      if (mounted.current) setPending(null);
    }
  };

  return { pending, failed, clearFailed: () => setFailed(null), create };
}
