/**
 * Owns the model, its history and the controlled value (MI-05).
 *
 * `source` is the markup the model was read from, so an external value is compared as written and
 * never re-serialized (which could differ for data with no escapes). When the parent does not take
 * an edit, the box goes back to `value`; any other external value starts a new history.
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { mapCaret } from '../../core/caret';
import { diffMentions, type EditResult } from '../../core/edit';
import { createHistory, record, redo, undo, type EditKind, type History } from '../../core/history';
import { parseMarkup } from '../../core/parse';
import { serializeMentions } from '../../core/serialize';
import type { Mention, TextSelection } from '../../core/types';
import type { MentionsInputProps, TextBoxElement } from '../types';
import { revealCaret } from './scroll';

interface State {
  history: History;
  source: string;
  /** Trigger characters and line mode used to read `source`. */
  format: string;
  /** History before the last edit, to return to it if a controlled parent rejects the edit. */
  before: { history: History; source: string } | null;
  /** Grows whenever the caret has to be written back to the box. */
  sync: number;
}

function read(source: string, chars: readonly string[], singleLine: boolean) {
  // Text boxes normalize line breaks, and offsets must match what they hold.
  const normalized = source.replace(/\r\n?/g, '\n');
  return parseMarkup(singleLine ? normalized.replace(/\n/g, ' ') : normalized, chars);
}

function load(source: string, chars: readonly string[], singleLine: boolean): History {
  const model = read(source, chars, singleLine);
  const end = model.plainText.length;
  return createHistory({ model, selection: { start: end, end } });
}

function adopt(state: State, source: string, chars: readonly string[], singleLine: boolean): State {
  const format = `${chars.join('')}|${singleLine}`;
  const sync = state.sync + 1;
  if (state.before?.source === source && state.format === format) {
    return { ...state.before, format, before: null, sync };
  }
  const { plainText, mentions } = read(source, chars, singleLine);
  const { model, selection } = state.history.present;
  const caret = mapCaret(model.plainText, plainText, selection.end);
  const history = createHistory({
    model: { plainText, mentions },
    selection: { start: caret, end: caret },
  });
  return { history, source, format, before: null, sync };
}

export function useMentionsState(
  props: MentionsInputProps,
  chars: readonly string[],
  boxRef: RefObject<TextBoxElement | null>,
  mirrorRef: RefObject<HTMLElement | null>,
  announce: (added: Mention[], removed: Mention[]) => void,
) {
  const { value, defaultValue = '', singleLine = false } = props;
  const format = `${chars.join('')}|${singleLine}`;
  const [state, setState] = useState<State>(() => {
    const source = value ?? defaultValue;
    return { history: load(source, chars, singleLine), source, format, before: null, sync: 0 };
  });
  const source = value ?? state.source;
  if (source !== state.source || format !== state.format) {
    setState(adopt(state, source, chars, singleLine));
  }

  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  });
  const update = (next: State) => {
    stateRef.current = next;
    setState(next);
  };

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!state.sync || !box) return;
    const { model, selection } = stateRef.current.history.present;
    // A form reset changes the box behind the back of React.
    if (box.value !== model.plainText) box.value = model.plainText;
    box.setSelectionRange(selection.start, selection.end);
    if (mirrorRef.current) revealCaret(box, mirrorRef.current, selection.end);
  }, [state.sync, boxRef, mirrorRef]);

  const notify = (added: Mention[], removed: Mention[]) => {
    removed.forEach((mention) => props.onMentionRemove?.(mention));
    added.forEach((mention) => props.onMentionAdd?.(mention));
    announce(added, removed);
  };

  const publish = (history: History, force: boolean) => {
    const current = stateRef.current;
    const { model } = history.present;
    const next = serializeMentions(model, chars);
    update({
      history,
      source: next,
      format: current.format,
      before: { history: current.history, source: current.source },
      sync: current.sync + (force ? 1 : 0),
    });
    if (next !== current.source) props.onChange?.(next, model);
  };

  return {
    ...state.history.present,
    getPresent: () => stateRef.current.history.present,
    /** Records an edit; `domText` is what the box already shows, when it made the change. */
    commit(result: EditResult, kind: EditKind, before: TextSelection, domText?: string) {
      const { model, selection, added, removed } = result;
      const history = record(
        stateRef.current.history,
        { model, selection },
        { kind, before, time: Date.now() },
      );
      publish(history, model.plainText !== domText);
      notify(added, removed);
    },
    moveCaret(selection: TextSelection) {
      const current = stateRef.current;
      const { present } = current.history;
      if (present.selection.start === selection.start && present.selection.end === selection.end) {
        return;
      }
      // A moved caret closes the typing group.
      const history = { ...current.history, present: { ...present, selection }, group: null };
      update({ ...current, history });
    },
    travel(direction: 'undo' | 'redo') {
      const { history } = stateRef.current;
      const next = direction === 'undo' ? undo(history) : redo(history);
      if (next === history) return;
      publish(next, true);
      const { added, removed } = diffMentions(history.present.model, next.present.model);
      notify(added, removed);
    },
    /** Back to `defaultValue`, as a form reset does; a controlled parent is asked to. */
    reset() {
      const current = stateRef.current;
      const sync = current.sync + 1;
      if (value === undefined) {
        const history = load(defaultValue, chars, singleLine);
        update({ ...current, history, source: defaultValue, before: null, sync });
      } else update({ ...current, sync });
      if (defaultValue !== current.source) {
        props.onChange?.(defaultValue, read(defaultValue, chars, singleLine));
      }
    },
  };
}

export type MentionsState = ReturnType<typeof useMentionsState>;
