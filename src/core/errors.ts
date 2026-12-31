export type MentionsErrorCode = 'LOAD_FAILED' | 'CREATE_FAILED' | 'INVALID_TRIGGER';

/** Every failure raised by the library; branch on `code`, not on the message. */
export class MentionsError extends Error {
  readonly code: MentionsErrorCode;
  readonly cause?: unknown;

  constructor(code: MentionsErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'MentionsError';
    this.code = code;
    this.cause = cause;
  }
}
