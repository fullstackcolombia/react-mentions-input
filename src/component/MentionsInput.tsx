/**
 * Root component (MI-05 to MI-11): a real `<textarea>` or `<input>` with a mirror behind it and the
 * suggestion list in a portal. It only composes the hooks and the interface.
 */
import { forwardRef, useRef, type FocusEvent, type KeyboardEvent } from 'react';
import { serializeMentions } from '../core/serialize';
import { useClipboard } from './hooks/useClipboard';
import { useFormReset } from './hooks/useFormReset';
import { useHandle } from './hooks/useHandle';
import { useMentionsState } from './hooks/useMentionsState';
import { useSuggestions } from './hooks/useSuggestions';
import { useTextBox } from './hooks/useTextBox';
import { useTriggers } from './hooks/useTriggers';
import { LABELS } from './labels';
import type { MentionsInputHandle, MentionsInputProps, TextBoxElement } from './types';
import { Announcer, useAnnouncement } from './ui/Announcer';
import { Mirror } from './ui/Mirror';
import { Popup } from './ui/Popup';

export const MentionsInput = forwardRef<MentionsInputHandle, MentionsInputProps>(
  function MentionsInput(props, ref) {
    const { singleLine = false, minRows = 3, maxRows = 10, theme = 'light' } = props;
    const labels = { ...LABELS[props.locale ?? 'en'], ...props.labels };
    const boxRef = useRef<TextBoxElement>(null);
    const mirrorRef = useRef<HTMLDivElement>(null);
    const { triggers, chars } = useTriggers(props.triggers, props.onError);
    const { message, announce, tooLong, notice } = useAnnouncement(labels, props.maxLength);
    const state = useMentionsState(props, chars, boxRef, mirrorRef, announce);
    const box = useTextBox(state, boxRef, props.maxLength);
    const clipboard = useClipboard(state, chars, props, tooLong);
    const editable = !props.disabled && !props.readOnly;
    const suggestions = useSuggestions(state, triggers, box.focused && editable, props, tooLong);
    const { open, activeIndex, listId, reopen } = suggestions;
    useHandle(ref, { state, boxRef, chars, props, reopen, onTooLong: tooLong });
    useFormReset(boxRef, state.reset);
    const text = box.draft ?? state.model.plainText;

    const onKeyDown = (event: KeyboardEvent<TextBoxElement>) => {
      // Keys belong to the IME while it composes (229 is what Safari sends for the last Enter).
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (box.onKeyDown(event) || suggestions.onKeyDown(event)) return;
      const modified = event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
      if (event.key !== 'Enter' || modified || !props.onSubmit || !editable) return;
      event.preventDefault();
      const { model } = state.getPresent();
      props.onSubmit(serializeMentions(model, chars), model);
    };

    const shared = {
      ...clipboard,
      className: 'rmi-box rmi-text',
      value: text,
      id: props.id,
      placeholder: props.placeholder,
      disabled: props.disabled,
      readOnly: props.readOnly,
      required: props.required,
      maxLength: props.maxLength,
      autoFocus: props.autoFocus,
      'aria-label': props['aria-label'],
      'aria-labelledby': props['aria-labelledby'],
      'aria-describedby': props['aria-describedby'],
      'aria-autocomplete': 'list' as const,
      'aria-haspopup': 'listbox' as const,
      'aria-controls': open ? listId : undefined,
      'aria-activedescendant': open && activeIndex !== -1 ? `${listId}-${activeIndex}` : undefined,
      onChange: box.onChange,
      onSelect: box.onSelect,
      onCompositionStart: box.onCompositionStart,
      onCompositionEnd: box.onCompositionEnd,
      onKeyDown,
      onFocus: (event: FocusEvent<TextBoxElement>) => {
        box.setFocused(true);
        props.onFocus?.(event);
      },
      onBlur: (event: FocusEvent<TextBoxElement>) => {
        box.setFocused(false);
        props.onBlur?.(event);
      },
    };

    return (
      <div
        className={['rmi-root', props.className].filter(Boolean).join(' ')}
        style={props.style}
        data-rmi-theme={theme}
        data-single-line={singleLine || undefined}
        data-disabled={props.disabled || undefined}
      >
        {singleLine ? (
          <input
            {...shared}
            ref={boxRef as React.RefObject<HTMLInputElement>}
            type="text"
            role="combobox"
            aria-expanded={open}
            autoComplete="off"
          />
        ) : (
          <textarea
            {...shared}
            ref={boxRef as React.RefObject<HTMLTextAreaElement>}
            rows={minRows}
          />
        )}
        <Mirror
          boxRef={boxRef}
          mirrorRef={mirrorRef}
          text={text}
          mentions={box.draft === null ? state.model.mentions : []}
          anchor={open ? suggestions.active!.start : null}
          minRows={minRows}
          maxRows={maxRows}
        />
        {props.name !== undefined && (
          <input
            type="hidden"
            name={props.name}
            value={serializeMentions(state.model, chars)}
            disabled={props.disabled}
          />
        )}
        {notice && (
          <div className="rmi-notice" aria-hidden="true">
            {notice}
          </div>
        )}
        <Announcer suggestions={suggestions} labels={labels} message={message} />
        {open && (
          <Popup
            suggestions={suggestions}
            labels={labels}
            theme={theme}
            style={props.style}
            container={props.portalContainer}
            boxRef={boxRef}
            mirrorRef={mirrorRef}
          />
        )}
      </div>
    );
  },
);
