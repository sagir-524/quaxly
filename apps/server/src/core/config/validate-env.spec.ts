import { validateEnv } from './validate-env';

describe('validateEnv', () => {
  const base = {
    DATABASE_URL: 'postgres://u:p@localhost:5432/db',
    REDIS_URL: 'redis://localhost:6379',
    APP_URL: 'http://localhost:4200',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    SMTP_URL: 'smtp://localhost:1025',
    MAIL_FROM: 'Quaxly <no-reply@quaxly.local>',
  };

  it('applies defaults and coerces values', () => {
    expect(
      validateEnv({ ...base, PORT: '4000', OPENAPI_ENABLED: 'false' }),
    ).toEqual({
      ...base,
      NODE_ENV: 'development',
      PORT: 4000,
      LOG_LEVEL: 'info',
      OPENAPI_ENABLED: false,
      JWT_ACCESS_TTL_SECONDS: 900,
      JWT_REFRESH_TTL_SECONDS: 604800,
      INVITE_TTL_HOURS: 72,
      PASSWORD_RESET_TTL_MINUTES: 30,
    });
  });

  it('throws when DATABASE_URL is missing', () => {
    expect(() => validateEnv({ ...base, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('throws when DATABASE_URL is not a postgres URL', () => {
    expect(() =>
      validateEnv({ ...base, DATABASE_URL: 'mysql://localhost/db' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('rejects short JWT secrets', () => {
    expect(() => validateEnv({ ...base, JWT_ACCESS_SECRET: 'short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
  });

  it('rejects identical access and refresh secrets', () => {
    expect(() =>
      validateEnv({ ...base, JWT_REFRESH_SECRET: base.JWT_ACCESS_SECRET }),
    ).toThrow(/JWT_REFRESH_SECRET/);
  });
});
