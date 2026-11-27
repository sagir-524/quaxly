import { emailSchema, newPasswordSchema } from './common.schemas';

const messages = (r: {
  success: boolean;
  error?: { issues: { message: string }[] };
}) => (r.success ? [] : (r.error?.issues.map((i) => i.message) ?? []));

describe('common schemas', () => {
  it('gives one friendly message per email problem', () => {
    expect(messages(emailSchema.safeParse(''))).toEqual(['Enter your email.']);
    expect(messages(emailSchema.safeParse('nope'))).toEqual([
      'Enter a valid email address.',
    ]);
    expect(emailSchema.parse('  Ada@Example.COM ')).toBe('ada@example.com');
  });

  it('stops at "Enter a password." for an empty password', () => {
    expect(messages(newPasswordSchema.safeParse(''))).toEqual([
      'Enter a password.',
    ]);
    expect(messages(newPasswordSchema.safeParse('short'))).toEqual([
      'Use at least 12 characters.',
    ]);
  });
});
