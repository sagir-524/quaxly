import { loginRequestSchema, userSchema } from './auth.schemas';

describe('auth schemas', () => {
  it('trims and lowercases the login email', () => {
    expect(
      loginRequestSchema.parse({ email: ' ADMIN@Quaxly.local', password: 'x' }),
    ).toEqual({ email: 'admin@quaxly.local', password: 'x' });
  });

  it('strips unknown fields from a user (e.g. a password hash)', () => {
    const row = {
      id: '01a218b2-5311-7d0c-8572-86fa7f306cc0',
      email: 'a@b.co',
      name: 'A',
      isSuperadmin: false,
      avatarUrl: null,
      roles: [],
      permissions: ['roles.view'],
      passwordHash: 'secret',
    };
    expect(userSchema.parse(row)).not.toHaveProperty('passwordHash');
  });
});
