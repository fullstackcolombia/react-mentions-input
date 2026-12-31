/**
 * Turns the events of the real text box into edits of the model (MI-05, MI-09).
 *
 * While an IME composes, the box must not be rewritten. An edit that would need it (it cuts a
 * mention or passes `maxLength`) is held as a draft and applied when the composition ends; the rest
 * are applied at once, so suggestions keep working on keyboards that compose every word.
 */
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { applyTextChange } from '../../core/edit';
import type { EditKind } from '../../core/history';
import type { TextSelection } from '../../core/types';
import type { TextBoxElement } from '../types';
import { useLatest } from './useLatest';
import type { MentionsState } from './useMentionsState';

const selectionOf = (box: TextBoxElement): TextSelection => ({
  start: box.selectionStart ?? box.value.length,
  end: box.selectionEnd ?? box.value.length,
});

function editKind(inputType: string): EditKind {
  if (inputType.startsWith('delete')) return 'delete';
  return inputType === 'insertFromPaste' || inputType === 'insertFromDrop' ? 'paste' : 'typing';
}

export function useTextBox(
  state: MentionsState,
  boxRef: RefObject<TextBoxElement | null>,
  maxLength: number | undefined,
) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const composing = useRef(false);
  const before = useRef<TextSelection>(state.selection);
  const latest = useLatest(state);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const onBeforeInput = (event: Event) => {
      const { inputType } = event as InputEvent;
      if (inputType === 'historyUndo' || inputType === 'historyRedo') {
        event.preventDefault();
        latest.current.travel(inputType === 'historyUndo' ? 'undo' : 'redo');
      }
      if (!composing.current) before.current = selectionOf(box);
    };
    box.addEventListener('beforeinput', onBeforeInput);
    return () => box.removeEventListener('beforeinput', onBeforeInput);
  }, [boxRef, latest]);

  const apply = (box: TextBoxElement, inputType: string) => {
    const { model, selection } = state.getPresent();
    // The last reported selection is only trusted if it still fits the text.
    const previous = before.current.end <= model.plainText.length ? before.current : selection;
    const result = applyTextChange(model, box.value, previous, selectionOf(box), maxLength);
    if (composing.current && result.model.plainText !== box.value) return setDraft(box.value);
    // Losing a whole mention is its own undo step.
    const kind = result.removed.length ? 'other' : editKind(inputType);
    before.current = result.selection;
    state.commit(result, kind, previous, box.value);
  };

  return {
    focused,
    setFocused,
    /** Text shown while a composition is held, else `null`. */
    draft,
    onCompositionStart() {
      composing.current = true;
      if (boxRef.current) before.current = selectionOf(boxRef.current);
    },
    onCompositionEnd() {
      composing.current = false;
      if (draft === null || !boxRef.current) return;
      setDraft(null);
      apply(boxRef.current, 'insertText');
    },
    onSelect() {
      const box = boxRef.current;
      if (!box || composing.current || box.value !== state.getPresent().model.plainText) return;
      before.current = selectionOf(box);
      state.moveCaret(before.current);
    },
    onChange(event: ChangeEvent<TextBoxElement>) {
      apply(event.target, (event.nativeEvent as Partial<InputEvent>).inputType ?? '');
    },
    /** Undo and redo shortcuts; true when the key was used. */
    onKeyDown(event: KeyboardEvent<TextBoxElement>): boolean {
      if (boxRef.current && draft === null) before.current = selectionOf(boxRef.current);
      if (!(event.ctrlKey || event.metaKey) || event.altKey || boxRef.current?.readOnly) {
        return false;
      }
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return false;
      event.preventDefault();
      state.travel(key === 'y' || event.shiftKey ? 'redo' : 'undo');
      return true;
    },
  };
}
