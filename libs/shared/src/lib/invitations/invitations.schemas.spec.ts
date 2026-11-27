import {
  acceptInvitationRequestSchema,
  createInvitationRequestSchema,
} from './invitations.schemas';

describe('invitation schemas', () => {
  it('normalizes the invitee email', () => {
    expect(
      createInvitationRequestSchema.parse({ email: '  Jane@Example.COM ' }),
    ).toEqual({ email: 'jane@example.com', roleIds: [] });
  });

  it('requires a password of at least 12 characters on accept', () => {
    const base = { token: 'x'.repeat(43), name: 'Jane' };
    expect(
      acceptInvitationRequestSchema.safeParse({ ...base, password: 'short' })
        .success,
    ).toBe(false);
    expect(
      acceptInvitationRequestSchema.safeParse({
        ...base,
        password: 'long-enough-password',
      }).success,
    ).toBe(true);
  });
});
