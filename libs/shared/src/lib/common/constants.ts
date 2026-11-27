// Plain constants with no Zod import (`@quaxly/shared/constants`), for code that
// only needs the numbers, e.g. a "12 characters minimum" hint or a character counter.

/** Passwords chosen by users (accepting an invitation, and later password changes). */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 256;

/** Maximum length of a profile bio (also enforced by a database check). */
export const BIO_MAX_LENGTH = 500;
