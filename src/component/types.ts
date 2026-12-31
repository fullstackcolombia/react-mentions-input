/** Public types of `<MentionsInput>` and `<MentionsText>` (MI-05 to MI-11). */
import type { CSSProperties, FocusEventHandler, ReactNode } from 'react';
import type { MentionsError } from '../core/errors';
import type { Mention, MentionItem, MentionsModel } from '../core/types';
import type { Labels, Locale } from './labels';

export interface MentionTrigger<T extends MentionItem = MentionItem> {
  /** One character, unique in the box: `@`, `#`, `/`… */
  char: string;
  /**
   * A fixed list, filtered here, or a loader that returns results already filtered. The loader
   * runs again when the query changes (or on retry), not when only its identity changes.
   */
  items: T[] | ((query: string, ctx: { signal: AbortSignal }) => Promise<T[]>);
  /** Accessible name of the list, e.g. "People". */
  name?: string;
  /** Characters needed before the list opens. Defaults to 0. */
  minChars?: number;
  /** Wait between keystrokes, only for loaders. Defaults to 200. */
  debounceMs?: number;
  /** Defaults to 8. */
  maxItems?: number;
  /** Whether the query may contain spaces ("@Ana Ru"). Defaults to true. */
  allowSpaces?: boolean;
  /** Enables the "Create" option when nothing matches exactly. */
  onCreate?(query: string): T | Promise<T>;
  renderItem?(item: T, state: { active: boolean; query: string }): ReactNode;
}

export type MentionsChange = MentionsModel;

export type MentionsTheme = 'light' | 'dark' | 'auto';

export interface MentionsInputProps {
  triggers: MentionTrigger[];
  /** Controlled value, as markup. */
  value?: string;
  /** Initial value of an uncontrolled box, as markup. */
  defaultValue?: string;
  onChange?: (value: string, details: MentionsChange) => void;
  onMentionAdd?: (mention: Mention) => void;
  onMentionRemove?: (mention: Mention) => void;
  onError?: (error: MentionsError) => void;
  /** Makes Enter send; Shift+Enter still breaks the line. */
  onSubmit?: (value: string, details: MentionsChange) => void;
  /** Longest plain text allowed (not markup). */
  maxLength?: number;
  /** Submits the markup in a `<form>` under this name. */
  name?: string;
  /** Uses the native validation of the browser. */
  required?: boolean;
  /** Uses an `<input>` instead of a `<textarea>`. */
  singleLine?: boolean;
  /** Defaults to 3. */
  minRows?: number;
  /** Rows after which the box scrolls. Defaults to 10. */
  maxRows?: number;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  /** Defaults to 'light'. */
  theme?: MentionsTheme;
  /** Defaults to 'en'. */
  locale?: Locale;
  labels?: Partial<Labels>;
  /** Where the list is rendered; defaults to the closest open `<dialog>` or `document.body`. */
  portalContainer?: HTMLElement | null;
  className?: string;
  /** Custom properties (`--rmi-*`) given here also reach the list. */
  style?: CSSProperties;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  onFocus?: FocusEventHandler;
  onBlur?: FocusEventHandler;
}

export type TextBoxElement = HTMLTextAreaElement | HTMLInputElement;

/** What the `ref` of `<MentionsInput>` gives. Insertions are ignored if disabled or read only. */
export interface MentionsInputHandle {
  focus(): void;
  blur(): void;
  /** Empties the box; can be undone. */
  clear(): void;
  /** At the caret, replacing the selection. */
  insertText(text: string): void;
  insertMention(trigger: string, item: MentionItem): void;
  /** Writes the trigger at the caret and opens its list, e.g. for an "@" button. */
  openSuggestions(trigger: string): void;
  getValue(): string;
  getPlainText(): string;
  getMentions(): Mention[];
  element: TextBoxElement | null;
}

export interface MentionsTextProps {
  /** Stored markup. */
  value: string;
  /** Characters that open a mention; defaults to the same as `parseMentions`. */
  triggers?: string[];
  renderMention?: (mention: Mention) => ReactNode;
  /** Defaults to 'light'. */
  theme?: MentionsTheme;
  className?: string;
  style?: CSSProperties;
}
