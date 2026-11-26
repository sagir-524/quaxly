import { safeReturnUrl } from './safe-return-url';

describe('safeReturnUrl', () => {
  it.each([
    ['/settings', '/settings'],
    ['/invitations?status=pending', '/invitations?status=pending'],
  ])('keeps the app path %s', (input, expected) => {
    expect(safeReturnUrl(input)).toBe(expected);
  });

  it.each([
    undefined,
    null,
    '',
    'dashboard',
    '//evil.com',
    '/\\evil.com',
    'https://evil.com',
  ])('falls back to the dashboard for %s', (input) => {
    expect(safeReturnUrl(input)).toBe('/dashboard');
  });
});
