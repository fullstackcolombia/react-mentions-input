/**
 * What screen readers hear (MI-10): the state of the list and the mentions added, removed or left
 * out. The regions are always mounted, or their first message would be lost.
 */
import { useEffect, useState } from 'react';
import type { Mention } from '../../core/types';
import type { Suggestions } from '../hooks/useSuggestions';
import type { Labels } from '../labels';

const names = (mentions: readonly Mention[]) => mentions.map((m) => m.trigger + m.label).join(', ');

/** How long the "no room" notice stays on screen. */
export const NOTICE_MS = 4000;

export function useAnnouncement(labels: Labels, maxLength: number | undefined) {
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState<{ text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // The same text twice is only read again if it changes.
  const say = (text: string) =>
    setMessage((previous) => (previous === text ? `${text}\u00a0` : text));

  /** Says, and shows for a moment, that a mention did not fit in `maxLength`. */
  const tooLong = (mention: string) => {
    const text = labels.tooLong
      .replace('{mention}', () => mention)
      .replace('{max}', String(maxLength));
    say(text);
    setNotice({ text });
  };

  const announce = (added: readonly Mention[], removed: readonly Mention[]) => {
    const parts = [
      added.length ? labels.mentionAdded.replace('{mention}', () => names(added)) : '',
      removed.length ? labels.mentionRemoved.replace('{mention}', () => names(removed)) : '',
    ];
    const text = parts.filter(Boolean).join('. ');
    if (text) say(text);
  };
  return { message, announce, tooLong, notice: notice?.text };
}

/** The line shown above the options, if any. */
export function statusMessage(suggestions: Suggestions, labels: Labels): string {
  const { creating, createFailed, active, status, options } = suggestions;
  if (creating) return labels.creating;
  if (createFailed) return labels.createError.replace('{query}', () => active!.query.trim());
  if (status === 'loading') return labels.loading;
  if (status === 'error') return labels.loadError;
  return options.length ? '' : labels.noResults;
}

function listAnnouncement(suggestions: Suggestions, labels: Labels): string {
  if (!suggestions.open) return '';
  const status = statusMessage(suggestions, labels);
  const count = suggestions.options.length;
  if (status) return status;
  return count === 1 ? labels.oneResult : labels.results.replace('{count}', String(count));
}

export function Announcer(props: { suggestions: Suggestions; labels: Labels; message: string }) {
  return (
    <>
      <div className="rmi-sr" role="status">
        {listAnnouncement(props.suggestions, props.labels)}
      </div>
      <div className="rmi-sr" aria-live="polite">
        {props.message}
      </div>
    </>
  );
}
