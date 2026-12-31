/**
 * The clipboard format shared by boxes of this plugin (MI-09). Anything can write to the clipboard,
 * so what is read is validated and only mentions of the triggers of the target box survive.
 */
import type { Mention, MentionsModel, TextSelection } from './types';

export const CLIPBOARD_TYPE = 'application/x-react-mentions-input';

/** The selected text with the mentions fully inside it. */
export function sliceModel(model: MentionsModel, { start, end }: TextSelection): MentionsModel {
  return {
    plainText: model.plainText.slice(start, end),
    mentions: model.mentions
      .filter((m) => m.start >= start && m.end <= end)
      .map((m) => ({ ...m, start: m.start - start, end: m.end - start })),
  };
}

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value !== '' && !/[\r\n]/.test(value);

/** Reads what `JSON.stringify(model)` wrote; `null` when it is not a usable fragment. */
export function readClipboard(data: string, triggers: readonly string[]): MentionsModel | null {
  let parsed: Partial<MentionsModel> | null;
  try {
    parsed = JSON.parse(data) as Partial<MentionsModel> | null;
  } catch {
    return null;
  }
  const plainText = parsed?.plainText;
  if (typeof plainText !== 'string' || !Array.isArray(parsed?.mentions)) return null;
  const mentions: Mention[] = [];
  let from = 0;
  for (const candidate of parsed.mentions as unknown[]) {
    const { trigger, id, label, start } = (candidate ?? {}) as Partial<Mention>;
    if (!isText(trigger) || !isText(id) || !isText(label) || !triggers.includes(trigger)) continue;
    if (typeof start !== 'number' || !Number.isInteger(start) || start < from) continue;
    const end = start + trigger.length + label.length;
    if (plainText.slice(start, end) !== trigger + label) continue;
    mentions.push({ trigger, id, label, start, end });
    from = end;
  }
  return { plainText: plainText.replace(/\r\n?/g, '\n'), mentions };
}
