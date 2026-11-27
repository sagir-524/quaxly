import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorResponse } from '@quaxly/shared';

/**
 * The HttpErrorResponse behind an error, also when a resource wrapped it
 * (resources may wrap non-Error values in an Error whose `cause` is the original).
 */
function asHttpError(err: unknown): HttpErrorResponse | null {
  if (err instanceof HttpErrorResponse) return err;
  const cause = (err as { cause?: unknown } | null)?.cause;
  return cause instanceof HttpErrorResponse ? cause : null;
}

/** HTTP status of a failed request, or null for non-HTTP errors. 0 means the network failed. */
export function httpStatus(err: unknown): number | null {
  return asHttpError(err)?.status ?? null;
}

/** The API's error message (first one if there are several), if the response carried one. */
export function apiErrorMessage(err: unknown): string | null {
  const body = asHttpError(err)?.error as Partial<ApiErrorResponse> | null;
  const message = body?.message;
  if (Array.isArray(message)) return message[0] ?? null;
  return typeof message === 'string' ? message : null;
}
