/** Shared data model of the mentions engine (MI-02, MI-03, MI-04). No React, no DOM. */

/** An entry that can be mentioned. */
export interface MentionItem {
  id: string;
  /** What gets inserted and shown. */
  label: string;
  /** Second line in the suggestion list. */
  description?: string;
  avatarUrl?: string;
  /** Extra words the search also looks at. */
  keywords?: string[];
  disabled?: boolean;
}

/** A mention located in the plain text. */
export interface Mention {
  trigger: string;
  id: string;
  label: string;
  /** UTF-16 offset in the plain text where the trigger sits. */
  start: number;
  /** UTF-16 offset right after the label: `end - start === trigger.length + label.length`. */
  end: number;
}

/** Plain text plus its mentions, sorted by `start` and never overlapping. */
export interface MentionsModel {
  plainText: string;
  mentions: Mention[];
}

/** A selection in the plain text; a caret has `start === end`. */
export interface TextSelection {
  start: number;
  end: number;
}
