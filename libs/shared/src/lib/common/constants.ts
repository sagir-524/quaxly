// Plain constants with no Zod import, so the client can use them without
// pulling Zod into its bundle. Import them from `@quaxly/shared/constants`.

/** Passwords chosen by users (accepting an invitation, and later password changes). */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 256;
