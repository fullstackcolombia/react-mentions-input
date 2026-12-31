/** Writes the stored markup (MI-02). The counterpart of `parse.ts`. */
import { MentionsError } from './errors';
import { assertTrigger, DEFAULT_TRIGGERS } from './trigger-chars';
import type { MentionsModel } from './types';

/** Line breaks would cancel a mention when read back, so they become spaces. */
export function singleLineText(text: string): string {
  return text.replace(/[\r\n]+/g, ' ');
}

const escapePart = (text: string): string => singleLineText(text).replace(/[\\[\]()]/g, '\\$&');

/**
 * Escapes text the user wrote that would otherwise read as the start of a mention, so that typing
 * `@[x](y)` by hand never creates one after saving and loading.
 */
function escapeText(text: string, triggers: Set<string>): string {
  let out = '';
  let copied = 0;
  for (let i = 0; i < text.length; i++) {
    if (!triggers.has(text.charAt(i))) continue;
    let end = i + 1;
    while (text[end] === '\\') end++;
    if (text[end] === '[') {
      out += text.slice(copied, end) + '\\'.repeat(end - i);
      copied = end;
    }
    i = end - 1;
  }
  return out + text.slice(copied);
}

/**
 * Builds the markup of one mention.
 *
 * @throws {MentionsError} `INVALID_TRIGGER` for an unusable trigger, `CREATE_FAILED` for an item
 * with an empty label or id, which could not be read back.
 */
export function createMention(trigger: string, item: { id: string; label: string }): string {
  assertTrigger(trigger);
  if (!item.id || !item.label) {
    throw new MentionsError('CREATE_FAILED', 'A mention needs a non empty id and label');
  }
  return `${trigger}[${escapePart(item.label)}](${escapePart(item.id)})`;
}

/**
 * Turns a model back into the stored value.
 *
 * @param model Plain text and its mentions, sorted and not overlapping.
 * @param triggers The configured triggers; pass the same list used to read.
 */
export function serializeMentions(model: MentionsModel, triggers?: readonly string[]): string {
  const escaped = new Set([...DEFAULT_TRIGGERS, ...(triggers ?? [])]);
  let out = '';
  let copied = 0;
  for (const mention of model.mentions) {
    out += escapeText(model.plainText.slice(copied, mention.start), escaped);
    out += createMention(mention.trigger, mention);
    copied = mention.end;
  }
  return out + escapeText(model.plainText.slice(copied), escaped);
}
