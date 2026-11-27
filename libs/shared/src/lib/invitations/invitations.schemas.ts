import * as z from 'zod/mini';
import { userRefSchema } from '../auth/auth.schemas';
import {
  emailSchema,
  isoDateTimeSchema,
  listQueryShape,
  named,
  newPasswordSchema,
  paginatedSchema,
  personNameSchema,
} from '../common/common.schemas';
import { roleRefSchema } from '../roles/roles.schemas';

const invitationTokenSchema = z
  .string()
  .check(z.minLength(20), z.maxLength(128));

export const invitationStatusSchema = z.enum([
  'pending',
  'accepted',
  'declined',
  'revoked',
  'expired',
]);
export type InvitationStatus = z.infer<typeof invitationStatusSchema>;

/** POST /api/invitations */
export const createInvitationRequestSchema = named(
  z.object({
    email: emailSchema,
    name: z.optional(personNameSchema).register(z.globalRegistry, {
      description: 'Suggested display name for the invitee',
    }),
    roleIds: z._default(z.array(z.uuid()), []).register(z.globalRegistry, {
      description: 'Roles the new user gets when they accept',
    }),
  }),
  'CreateInvitationRequest',
);
export type CreateInvitationRequest = z.input<
  typeof createInvitationRequestSchema
>;

export const INVITATION_SORT_COLUMNS = [
  'email',
  'createdAt',
  'expiresAt',
] as const;
export type InvitationSortColumn = (typeof INVITATION_SORT_COLUMNS)[number];

/** GET /api/invitations */
export const listInvitationsQuerySchema = named(
  z.object({
    ...listQueryShape(INVITATION_SORT_COLUMNS, 'createdAt', 'desc'),
    status: z.optional(invitationStatusSchema),
  }),
  'ListInvitationsQuery',
);
export type ListInvitationsQuery = z.input<typeof listInvitationsQuerySchema>;

/** POST /api/invitations/verify */
export const verifyInvitationRequestSchema = named(
  z.object({ token: invitationTokenSchema }),
  'VerifyInvitationRequest',
);
export type VerifyInvitationRequest = z.input<
  typeof verifyInvitationRequestSchema
>;

/** POST /api/invitations/accept */
export const acceptInvitationRequestSchema = named(
  z.object({
    token: invitationTokenSchema,
    name: personNameSchema,
    password: newPasswordSchema,
  }),
  'AcceptInvitationRequest',
);
export type AcceptInvitationRequest = z.input<
  typeof acceptInvitationRequestSchema
>;

/** POST /api/invitations/decline */
export const declineInvitationRequestSchema = named(
  z.object({ token: invitationTokenSchema }),
  'DeclineInvitationRequest',
);
export type DeclineInvitationRequest = z.input<
  typeof declineInvitationRequestSchema
>;

/** An invitation with its audit trail (who invited, accepted, declined, revoked). */
export const invitationSchema = named(
  z.object({
    id: z.uuid(),
    email: z.email(),
    name: z.nullable(z.string()),
    status: invitationStatusSchema,
    expiresAt: isoDateTimeSchema,
    createdAt: isoDateTimeSchema,
    invitedBy: userRefSchema,
    acceptedBy: z.nullable(userRefSchema),
    acceptedAt: z.nullable(isoDateTimeSchema),
    declinedAt: z.nullable(isoDateTimeSchema),
    revokedBy: z.nullable(userRefSchema),
    revokedAt: z.nullable(isoDateTimeSchema),
    /** Roles the invitee gets on accept. */
    roles: z.array(roleRefSchema),
  }),
  'Invitation',
);
export type Invitation = z.infer<typeof invitationSchema>;

export const invitationListSchema = paginatedSchema(
  invitationSchema,
  'InvitationList',
);
export type InvitationList = z.infer<typeof invitationListSchema>;

/** Response of POST /api/invitations/verify: what the accept page shows. */
export const invitationPreviewSchema = named(
  z.object({
    email: z.email(),
    name: z.nullable(z.string()),
    invitedBy: z.string().register(z.globalRegistry, {
      description: "Inviter's name",
    }),
    expiresAt: isoDateTimeSchema,
  }),
  'InvitationPreview',
);
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
