/** Which characters may open a mention (MI-02). */
import { MentionsError } from './errors';

/**
 * Characters read as triggers when the caller does not say which ones it uses.
 *
 * It is a short allow list on purpose: `[text](url)` is a markdown link, so anything that commonly
 * sits right before one (space, `!` for images, `*`, `_`, `~`, quotes, punctuation) must not turn
 * it into a mention. A custom trigger outside this list has to be passed in `triggers`, both when
 * writing and when reading.
 */
export const DEFAULT_TRIGGERS = '@#$%&+/=^';

const FORBIDDEN_TRIGGER = /[\s\p{L}\p{N}[\]()\\]/u;

/**
 * A trigger is a single UTF-16 unit that is not whitespace, a letter, a digit, a bracket, a
 * parenthesis or a backslash: those would be ambiguous inside the markup or inside a word.
 */
export function isValidTrigger(char: string): boolean {
  return char.length === 1 && !FORBIDDEN_TRIGGER.test(char) && !/[\uD800-\uDFFF]/.test(char);
}

/** Throws `INVALID_TRIGGER` when `char` cannot be used as a trigger. */
export function assertTrigger(char: string): void {
  if (!isValidTrigger(char)) {
    throw new MentionsError('INVALID_TRIGGER', `Invalid mention trigger: ${JSON.stringify(char)}`);
  }
}
