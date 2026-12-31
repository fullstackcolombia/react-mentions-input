/** What the list shows for the trigger at the caret, and how it is operated (MI-06 to MI-08). */
import { useId, useState, type KeyboardEvent } from 'react';
import { detectTrigger } from '../../core/detect';
import { insertMention } from '../../core/edit';
import { filterItems, sameLabel, type FilteredItem } from '../../core/filter';
import type { MentionsInputProps, MentionTrigger } from '../types';
import { useAsyncItems } from './useAsyncItems';
import { useCreate } from './useCreate';
import { useLatest } from './useLatest';
import type { MentionsState } from './useMentionsState';

export type Option = ({ type: 'item' } & FilteredItem) | { type: 'create' } | { type: 'retry' };

const isEnabled = (option: Option) => option.type !== 'item' || !option.item.disabled;

export function useSuggestions(
  state: MentionsState,
  triggers: MentionTrigger[],
  enabled: boolean,
  { onError, maxLength }: Pick<MentionsInputProps, 'onError' | 'maxLength'>,
  onTooLong: (mention: string) => void,
) {
  const { model, selection } = state;
  const triggersRef = useLatest(triggers);
  const onErrorRef = useLatest(onError);
  const listId = `${useId()}-list`;
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [highlight, setHighlight] = useState({ key: '', index: 0 });

  const found =
    selection.start === selection.end
      ? detectTrigger(model.plainText, selection.start, model.mentions, triggers)
      : null;
  if (dismissed !== null && found?.start !== dismissed) setDismissed(null);
  const config = triggers.find((trigger) => trigger.char === found?.trigger);
  const active =
    enabled &&
    found &&
    config &&
    found.start !== dismissed &&
    found.query.length >= (config.minChars ?? 0)
      ? found
      : null;

  const items = active ? config!.items : null;
  const isAsync = typeof items === 'function';
  const loaded = useAsyncItems(
    isAsync ? active!.trigger : null,
    isAsync ? active!.query : '',
    triggersRef,
    onErrorRef,
  );
  const { pending, failed, clearFailed, create } = useCreate(
    state,
    onErrorRef,
    maxLength,
    onTooLong,
  );
  // A failure belongs to the query that caused it, and does not come back once that changes.
  const createFailed = failed !== null && failed.start === active?.start;
  if (createFailed && failed.query !== active.query) clearFailed();

  const options: Option[] = [];
  const status = isAsync ? loaded.status : 'done';
  const creating = pending !== null && pending.start === active?.start;
  if (active && config && !creating) {
    const { query } = active;
    const source = (Array.isArray(config.items) ? config.items : loaded.items).filter(
      (item) => item.id && item.label,
    );
    const limit = config.maxItems ?? 8;
    // Loaders already filtered: only the highlight ranges are computed for their results.
    const matches = isAsync
      ? source.slice(0, limit).map((item) => ({
          item,
          ranges: filterItems([item], query)[0]?.ranges ?? [],
        }))
      : filterItems(source, query, limit);
    options.push(...matches.map((match) => ({ type: 'item' as const, ...match })));
    const exact = source.some((item) => sameLabel(item.label, query));
    if (config.onCreate && status === 'done' && query.trim() && !exact) {
      options.push({ type: 'create' });
    }
    if (status === 'error') options.push({ type: 'retry' });
  }

  // "@Ana and then" with no match is prose, not a search.
  const prose = !options.length && status === 'done' && /\s/.test(active?.query ?? '');
  const open = Boolean(active && !prose);

  const key = active ? `${active.start} ${active.query}` : '';
  const current = highlight.key === key ? options[highlight.index] : undefined;
  const activeIndex =
    current && isEnabled(current) ? highlight.index : options.findIndex(isEnabled);

  const choose = (option: Option | undefined) => {
    if (!active || !config || !option || !isEnabled(option)) return;
    if (option.type === 'retry') loaded.retry();
    else if (option.type === 'create') void create(config, active);
    else {
      const before = state.getPresent();
      const result = insertMention(before.model, active, active.trigger, option.item, maxLength);
      if (result) state.commit(result, 'mention', before.selection);
      else onTooLong(active.trigger + option.item.label);
    }
  };

  const move = (step: 1 | -1) => {
    let index = activeIndex;
    for (let i = 0; i < options.length; i++) {
      index = (index + step + options.length) % options.length;
      if (isEnabled(options[index]!)) return setHighlight({ key, index });
    }
  };

  /** True when the list used the key. */
  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (!open) return false;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    if (event.key === 'Escape') {
      // Also keeps a surrounding modal or <dialog> from closing.
      event.stopPropagation();
      setDismissed(active!.start);
    } else if (activeIndex === -1) {
      // While results are on their way, Enter must not send half a name. Escape gets out.
      const waiting = creating || status === 'loading';
      if (!waiting || event.key !== 'Enter') return false;
    } else if (event.key === 'ArrowDown') move(1);
    else if (event.key === 'ArrowUp') move(-1);
    else if (event.key === 'Enter' || event.key === 'Tab') choose(options[activeIndex]);
    else return false;
    event.preventDefault();
    return true;
  };

  return {
    open,
    active,
    config,
    options,
    status,
    creating,
    createFailed: createFailed && failed.query === active.query,
    activeIndex,
    listId,
    choose,
    onKeyDown,
    /** Forgets an Escape, so the list can open again in the same place. */
    reopen: () => setDismissed(null),
    setActive: (index: number) => setHighlight({ key, index }),
  };
}

export type Suggestions = ReturnType<typeof useSuggestions>;
