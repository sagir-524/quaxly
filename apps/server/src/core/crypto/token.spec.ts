import { generateToken, hashToken } from './token';

describe('email tokens', () => {
  it('generates unique URL-safe tokens and stores only a hash', () => {
    const a = generateToken();
    const b = generateToken();
    expect(a.token).toMatch(/^[\w-]{43}$/);
    expect(a.token).not.toEqual(b.token);
    expect(a.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.tokenHash).not.toContain(a.token);
    expect(hashToken(a.token)).toEqual(a.tokenHash);
  });
});
