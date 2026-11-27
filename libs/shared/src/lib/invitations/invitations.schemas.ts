import * as z from 'zod/mini';
import { userRefSchema } from '../auth/auth.schemas';
import {
  emailSchema,
  isoDateTimeSchema,
  named,
  newPasswordSchema,
  personNameSchema,
} from '../common/common.schemas';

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
  }),
  'CreateInvitationRequest',
);
export type CreateInvitationRequest = z.input<
  typeof createInvitationRequestSchema
>;

/** GET /api/invitations?status= */
export const listInvitationsQuerySchema = named(
  z.object({ status: z.optional(invitationStatusSchema) }),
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
  }),
  'Invitation',
);
export type Invitation = z.infer<typeof invitationSchema>;

export const invitationListSchema = named(
  z.array(invitationSchema),
  'InvitationList',
);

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
