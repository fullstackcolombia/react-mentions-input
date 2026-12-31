/** Copy, cut and paste keeping mentions between boxes of the plugin (MI-09). */
import type { ClipboardEvent } from 'react';
import { CLIPBOARD_TYPE, readClipboard, sliceModel } from '../../core/clipboard';
import { replaceRange, replaceWithin } from '../../core/edit';
import type { TextSelection } from '../../core/types';
import type { MentionsInputProps, TextBoxElement } from '../types';
import type { MentionsState } from './useMentionsState';

const selectionOf = (box: TextBoxElement): TextSelection => ({
  start: box.selectionStart ?? 0,
  end: box.selectionEnd ?? 0,
});

export function useClipboard(
  state: MentionsState,
  chars: readonly string[],
  props: MentionsInputProps,
  onTooLong: (mention: string) => void,
) {
  const locked = props.disabled || props.readOnly;

  /** Leaves to the browser any selection without mentions. */
  const write = (event: ClipboardEvent<TextBoxElement>, cut: boolean) => {
    const { model } = state.getPresent();
    const selection = selectionOf(event.currentTarget);
    if (selection.start === selection.end) return;
    const touched = model.mentions.filter(
      (m) => m.start < selection.end && m.end > selection.start,
    );
    // Cutting takes whole mentions, so what is copied is what leaves the box.
    const range = cut
      ? {
          start: Math.min(selection.start, ...touched.map((m) => m.start)),
          end: Math.max(selection.end, ...touched.map((m) => m.end)),
        }
      : selection;
    const fragment = sliceModel(model, range);
    if (!fragment.mentions.length) return;
    event.preventDefault();
    event.clipboardData.setData('text/plain', fragment.plainText);
    event.clipboardData.setData(CLIPBOARD_TYPE, JSON.stringify(fragment));
    if (cut && !locked) {
      state.commit(replaceRange(model, range, { plainText: '', mentions: [] }), 'other', selection);
    }
  };

  return {
    onCopy: (event: ClipboardEvent<TextBoxElement>) => write(event, false),
    onCut: (event: ClipboardEvent<TextBoxElement>) => write(event, true),
    /** Only plain text is ever inserted: `text/html` is not read. */
    onPaste(event: ClipboardEvent<TextBoxElement>) {
      const data = event.clipboardData;
      const own = readClipboard(data.getData(CLIPBOARD_TYPE), chars);
      const text = data.getData('text/plain').replace(/\r\n?/g, '\n');
      let fragment = own ?? { plainText: text, mentions: [] };
      if (!fragment.plainText) return;
      event.preventDefault();
      if (locked) return;
      if (props.singleLine) {
        // One character for one, so the mentions stay in place.
        fragment = { ...fragment, plainText: fragment.plainText.replace(/\n/g, ' ') };
      }
      const selection = selectionOf(event.currentTarget);
      const { model } = state.getPresent();
      const result = replaceWithin(model, selection, fragment, props.maxLength);
      const lost = fragment.mentions[result.added.length];
      if (lost) onTooLong(lost.trigger + lost.label);
      state.commit(result, 'paste', selection);
    },
  };
}
