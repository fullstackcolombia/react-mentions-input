/**
 * The suggestion list, in a portal so no `overflow` cuts it (MI-06). Inside a modal `<dialog>` it
 * mounts in the dialog: anything on `body` stays under the top layer. It never takes the focus.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { Option, Suggestions } from '../hooks/useSuggestions';
import { usePopupPosition } from '../hooks/usePopupPosition';
import type { Labels } from '../labels';
import type { MentionsTheme, TextBoxElement } from '../types';
import { statusMessage } from './Announcer';
import { OptionContent } from './OptionContent';

export interface PopupProps {
  suggestions: Suggestions;
  labels: Labels;
  theme: MentionsTheme;
  style: CSSProperties | undefined;
  container: HTMLElement | null | undefined;
  boxRef: React.RefObject<TextBoxElement | null>;
  mirrorRef: React.RefObject<HTMLDivElement | null>;
}

/** Only the custom properties of the root travel with the list, not its layout. */
function variables(style: CSSProperties | undefined): CSSProperties {
  return Object.fromEntries(Object.entries(style ?? {}).filter(([key]) => key.startsWith('--')));
}

export function Popup(props: PopupProps) {
  const { suggestions, labels, container, boxRef, mirrorRef } = props;
  const { options, activeIndex, listId, config, active } = suggestions;
  const popupRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<Element | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    setTarget(container ?? box?.closest('dialog[open]') ?? box?.ownerDocument.body ?? null);
  }, [container, boxRef]);
  usePopupPosition(popupRef, mirrorRef, boxRef, target);

  const activeId = activeIndex === -1 ? undefined : `${listId}-${activeIndex}`;
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  if (!target) return null;

  const content = (option: Option, selected: boolean) => {
    if (option.type === 'retry') return labels.retry;
    if (option.type === 'create') {
      return labels.create.replace('{query}', () => active!.query.trim());
    }
    const state = { active: selected, query: active!.query };
    return config?.renderItem?.(option.item, state) ?? <OptionContent {...option} />;
  };

  const message = statusMessage(suggestions, labels);

  return createPortal(
    <div
      ref={popupRef}
      className="rmi-popup"
      data-rmi-theme={props.theme}
      data-trigger={active?.trigger}
      style={variables(props.style)}
      // Keeps the focus, and so the caret, in the text box.
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
    >
      {message && (
        // Read by `Announcer`, which is mounted before the list.
        <div className="rmi-status" aria-hidden="true">
          {message}
        </div>
      )}
      <ul
        className="rmi-list"
        role="listbox"
        id={listId}
        aria-label={config?.name ?? labels.suggestions}
      >
        {options.map((option, index) => (
          <li
            key={option.type === 'item' ? `item-${option.item.id}` : option.type}
            id={`${listId}-${index}`}
            className={`rmi-option rmi-option-${option.type}`}
            role="option"
            aria-selected={index === activeIndex}
            aria-disabled={(option.type === 'item' && option.item.disabled) || undefined}
            onMouseMove={() => index !== activeIndex && suggestions.setActive(index)}
            onClick={() => suggestions.choose(option)}
          >
            {content(option, index === activeIndex)}
          </li>
        ))}
      </ul>
    </div>,
    target,
  );
}
