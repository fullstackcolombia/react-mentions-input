/** Just what the style test reads: Node types would leak its globals into the library. */
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
