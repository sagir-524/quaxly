import type { Type } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MailClass<M extends Mailable<any> = Mailable<any>> = Type<M>;

/** The data a mail class renders. Must be JSON-serializable: it's stored in Redis (use ISO strings, not Dates). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MailDataOf<M extends Mailable<any>> = Parameters<M['render']>[0];

export interface MailJobData {
  to: string;
  data: unknown;
  /** Request that queued the mail, for log correlation. */
  reqId?: string;
}
