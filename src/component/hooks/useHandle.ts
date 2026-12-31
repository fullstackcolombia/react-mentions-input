/** The imperative handle of the `ref` (MI-11). */
import { useImperativeHandle, type Ref, type RefObject } from 'react';
import { insertMention, replaceRange, replaceWithin } from '../../core/edit';
import { MentionsError } from '../../core/errors';
import { serializeMentions } from '../../core/serialize';
import type { MentionsInputHandle, MentionsInputProps, TextBoxElement } from '../types';
import type { MentionsState } from './useMentionsState';

interface Context {
  state: MentionsState;
  boxRef: RefObject<TextBoxElement | null>;
  chars: readonly string[];
  props: MentionsInputProps;
  reopen: () => void;
  onTooLong: (mention: string) => void;
}

export function useHandle(ref: Ref<MentionsInputHandle>, context: Context) {
  useImperativeHandle(ref, () => {
    const { state, boxRef, chars, props, reopen, onTooLong } = context;
    const locked = props.disabled || props.readOnly;

    const insertText = (text: string) => {
      if (locked) return;
      const { model, selection } = state.getPresent();
      const plainText = text.replace(/\r\n?/g, '\n');
      const fragment = {
        plainText: props.singleLine ? plainText.replace(/\n/g, ' ') : plainText,
        mentions: [],
      };
      state.commit(replaceWithin(model, selection, fragment, props.maxLength), 'other', selection);
    };
    /** A space, when the caret sits right after a word. */
    const gap = () => {
      const { model, selection } = state.getPresent();
      return /\S$/.test(model.plainText.slice(0, selection.start)) ? ' ' : '';
    };

    return {
      focus: () => boxRef.current?.focus(),
      blur: () => boxRef.current?.blur(),
      clear() {
        const { model, selection } = state.getPresent();
        const all = { start: 0, end: model.plainText.length };
        state.commit(replaceRange(model, all, { plainText: '', mentions: [] }), 'other', selection);
      },
      insertText,
      insertMention(trigger, item) {
        if (locked) return;
        if (!chars.includes(trigger) || !item.id || !item.label) {
          const message = `Cannot insert a mention of ${JSON.stringify(trigger)}`;
          return props.onError?.(new MentionsError('INVALID_TRIGGER', message));
        }
        const { model, selection } = state.getPresent();
        // One commit, so the space and the mention are a single undo step.
        const spaced = replaceRange(model, selection, { plainText: gap(), mentions: [] });
        const result = insertMention(
          spaced.model,
          spaced.selection,
          trigger,
          item,
          props.maxLength,
        );
        if (!result) return onTooLong(trigger + item.label);
        state.commit({ ...result, removed: spaced.removed }, 'mention', selection);
      },
      openSuggestions(trigger) {
        if (locked || !chars.includes(trigger)) return;
        boxRef.current?.focus();
        reopen();
        const { model, selection } = state.getPresent();
        const typed = model.plainText.slice(0, selection.end).endsWith(trigger);
        if (selection.start !== selection.end || !typed) insertText(gap() + trigger);
      },
      getValue: () => serializeMentions(state.getPresent().model, chars),
      getPlainText: () => state.getPresent().model.plainText,
      getMentions: () => state.getPresent().model.mentions,
      get element() {
        return boxRef.current;
      },
    };
  });
}
