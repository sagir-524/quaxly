import {
  generateInvitationToken,
  hashInvitationToken,
} from './invitation-token';

describe('invitation tokens', () => {
  it('generates unique URL-safe tokens and stores only a hash', () => {
    const a = generateInvitationToken();
    const b = generateInvitationToken();
    expect(a.token).toMatch(/^[\w-]{43}$/);
    expect(a.token).not.toEqual(b.token);
    expect(a.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.tokenHash).not.toContain(a.token);
    expect(hashInvitationToken(a.token)).toEqual(a.tokenHash);
  });
});
