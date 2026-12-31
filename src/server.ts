/**
 * `@fullstackcolombia/react-mentions-input/server` (MI-01): reads mentions in Route Handlers,
 * Server Actions or any Node code. It must never import React nor carry `"use client"`.
 *
 * Values sent by a client are not trustworthy: check the ids against the tenant before notifying.
 */
export { MentionsError, type MentionsErrorCode } from './core/errors';
export { parseMentions, toPlainText } from './core/parse';
export { createMention } from './core/serialize';
export type { Mention, MentionItem } from './core/types';
