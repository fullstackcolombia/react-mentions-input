/**
 * Keeps the caret in a sensible place when the text is replaced from outside (MI-05): it stays if
 * the text before it did not change, moves with the text after it, and otherwise goes to the end of
 * what changed. A caret at the end stays at the end.
 */
export function mapCaret(previous: string, next: string, caret: number): number {
  if (caret >= previous.length) return next.length;
  let prefix = 0;
  while (prefix < next.length && previous[prefix] === next[prefix]) prefix++;
  if (caret <= prefix) return caret;
  let suffix = 0;
  const max = Math.min(previous.length, next.length) - prefix;
  while (suffix < max && previous.at(-1 - suffix) === next.at(-1 - suffix)) suffix++;
  return next.length - Math.min(suffix, previous.length - caret);
}
