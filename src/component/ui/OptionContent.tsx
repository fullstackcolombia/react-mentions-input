/** What one row of the list shows (MI-06): avatar, highlighted label and description. */
import type { ReactNode } from 'react';
import type { FilteredItem, MatchRange } from '../../core/filter';

function highlight(label: string, ranges: readonly MatchRange[]): ReactNode[] {
  const out: ReactNode[] = [];
  let copied = 0;
  for (const [start, end] of ranges) {
    out.push(label.slice(copied, start));
    out.push(
      <mark key={start} className="rmi-match">
        {label.slice(start, end)}
      </mark>,
    );
    copied = end;
  }
  out.push(label.slice(copied));
  return out;
}

export function OptionContent({ item, ranges }: FilteredItem) {
  return (
    <>
      {item.avatarUrl && <img className="rmi-avatar" src={item.avatarUrl} alt="" />}
      <span className="rmi-option-text">
        <span className="rmi-option-label">{highlight(item.label, ranges)}</span>
        {item.description && <span className="rmi-option-description">{item.description}</span>}
      </span>
    </>
  );
}
