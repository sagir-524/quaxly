import { createHash, randomBytes } from 'node:crypto';

/**
 * 256-bit random token, URL safe, for links sent by email (invitations, password
 * resets). Store only its hash; the raw token goes to the recipient.
 */
export function generateToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashToken(token) };
}

/** sha256 (hex) of a token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
