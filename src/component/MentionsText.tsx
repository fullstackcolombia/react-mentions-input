/**
 * Shows a stored value with its mentions highlighted (MI-11). No state and no hooks; everything is
 * rendered as text, never as HTML.
 */
import { Fragment, type ReactNode } from 'react';
import { parseMarkup } from '../core/parse';
import type { MentionsTextProps } from './types';

export function MentionsText(props: MentionsTextProps) {
  const { value, triggers, renderMention, theme = 'light', className, style } = props;
  const { plainText, mentions } = parseMarkup(value, triggers);
  const out: ReactNode[] = [];
  let copied = 0;
  for (const mention of mentions) {
    out.push(plainText.slice(copied, mention.start));
    out.push(
      <Fragment key={mention.start}>
        {renderMention ? (
          renderMention(mention)
        ) : (
          <span className="rmi-mention" data-trigger={mention.trigger}>
            {plainText.slice(mention.start, mention.end)}
          </span>
        )}
      </Fragment>,
    );
    copied = mention.end;
  }
  out.push(plainText.slice(copied));
  return (
    <span
      className={['rmi-view', className].filter(Boolean).join(' ')}
      style={style}
      data-rmi-theme={theme}
    >
      {out}
    </span>
  );
}
