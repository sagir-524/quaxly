import { validateEnv } from './validate-env';

describe('validateEnv', () => {
  const base = { DATABASE_URL: 'postgres://u:p@localhost:5432/db' };

  it('applies defaults and coerces values', () => {
    expect(
      validateEnv({ ...base, PORT: '4000', OPENAPI_ENABLED: 'false' }),
    ).toEqual({
      ...base,
      NODE_ENV: 'development',
      PORT: 4000,
      OPENAPI_ENABLED: false,
    });
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('throws when DATABASE_URL is not a postgres URL', () => {
    expect(() => validateEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
