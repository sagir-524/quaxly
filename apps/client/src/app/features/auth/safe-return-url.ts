export const DEFAULT_SIGNED_IN_URL = '/dashboard';

/**
 * Accepts only app-relative paths, so a crafted `returnUrl` can't send the
 * user to another site after signing in (`//evil.com`, `/\evil.com`, `https://…`).
 */
export function safeReturnUrl(url: string | null | undefined): string {
  if (
    !url ||
    !url.startsWith('/') ||
    url.startsWith('//') ||
    url.startsWith('/\\')
  ) {
    return DEFAULT_SIGNED_IN_URL;
  }
  return url;
}
