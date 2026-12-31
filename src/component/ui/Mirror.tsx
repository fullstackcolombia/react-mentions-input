/**
 * Layer behind the text box that paints the background of each mention (MI-05). Its own text is
 * transparent; it must wrap exactly like the box, so nothing here may change the width of a glyph.
 */
import { type ReactNode, type RefObject } from 'react';
import type { Mention } from '../../core/types';
import { useBoxLayout } from '../hooks/useBoxLayout';
import type { TextBoxElement } from '../types';

export interface MirrorProps {
  boxRef: RefObject<TextBoxElement | null>;
  mirrorRef: RefObject<HTMLDivElement | null>;
  text: string;
  mentions: readonly Mention[];
  /** Offset where the list is anchored. */
  anchor: number | null;
  minRows: number;
  maxRows: number;
}

function segments(text: string, mentions: readonly Mention[], anchor: number | null): ReactNode[] {
  const out: ReactNode[] = [];
  let copied = 0;
  const plain = (to: number) => {
    if (anchor !== null && anchor >= copied && anchor < to) {
      out.push(text.slice(copied, anchor));
      // It wraps the trigger itself: an empty marker stays on the previous line when the word wraps.
      out.push(
        <span key="anchor" data-rmi-anchor="">
          {text.charAt(anchor)}
        </span>,
      );
      copied = anchor + 1;
    }
    out.push(text.slice(copied, to));
  };
  for (const mention of mentions) {
    plain(mention.start);
    out.push(
      <mark key={mention.start} className="rmi-mention" data-trigger={mention.trigger}>
        {text.slice(mention.start, mention.end)}
      </mark>,
    );
    copied = mention.end;
  }
  plain(text.length);
  return out;
}

export function Mirror({ boxRef, mirrorRef, text, mentions, anchor, ...rows }: MirrorProps) {
  useBoxLayout(boxRef, mirrorRef, rows.minRows, rows.maxRows);
  return (
    <div
      ref={mirrorRef as RefObject<HTMLDivElement>}
      className="rmi-mirror rmi-text"
      aria-hidden="true"
    >
      <div className="rmi-mirror-content">
        {segments(text, mentions, anchor)}
        {/* Gives a trailing line break its own line, as the text box does. */}
        {'\u200b'}
      </div>
    </div>
  );
}
