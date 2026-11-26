import { z } from 'zod';
import { userRefSchema } from '../auth/auth.schemas';
import {
  emailSchema,
  isoDateTimeSchema,
  newPasswordSchema,
  personNameSchema,
} from '../common/common.schemas';

const invitationTokenSchema = z.string().min(20).max(128);

export const invitationStatusSchema = z.enum([
  'pending',
  'accepted',
  'revoked',
  'expired',
]);
export type InvitationStatus = z.infer<typeof invitationStatusSchema>;

/** POST /api/invitations */
export const createInvitationRequestSchema = z
  .object({
    email: emailSchema,
    name: personNameSchema
      .optional()
      .describe('Suggested display name for the invitee'),
  })
  .meta({ id: 'CreateInvitationRequest' });
export type CreateInvitationRequest = z.input<
  typeof createInvitationRequestSchema
>;

/** GET /api/invitations?status= */
export const listInvitationsQuerySchema = z
  .object({ status: invitationStatusSchema.optional() })
  .meta({ id: 'ListInvitationsQuery' });
export type ListInvitationsQuery = z.input<typeof listInvitationsQuerySchema>;

/** POST /api/invitations/verify */
export const verifyInvitationRequestSchema = z
  .object({ token: invitationTokenSchema })
  .meta({ id: 'VerifyInvitationRequest' });
export type VerifyInvitationRequest = z.input<
  typeof verifyInvitationRequestSchema
>;

/** POST /api/invitations/accept */
export const acceptInvitationRequestSchema = z
  .object({
    token: invitationTokenSchema,
    name: personNameSchema,
    password: newPasswordSchema,
  })
  .meta({ id: 'AcceptInvitationRequest' });
export type AcceptInvitationRequest = z.input<
  typeof acceptInvitationRequestSchema
>;

/** An invitation with its audit trail (who invited, accepted, revoked). */
export const invitationSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    name: z.string().nullable(),
    status: invitationStatusSchema,
    expiresAt: isoDateTimeSchema,
    createdAt: isoDateTimeSchema,
    invitedBy: userRefSchema,
    acceptedBy: userRefSchema.nullable(),
    acceptedAt: isoDateTimeSchema.nullable(),
    revokedBy: userRefSchema.nullable(),
    revokedAt: isoDateTimeSchema.nullable(),
  })
  .meta({ id: 'Invitation' });
export type Invitation = z.infer<typeof invitationSchema>;

export const invitationListSchema = z
  .array(invitationSchema)
  .meta({ id: 'InvitationList' });

/** Response of POST /api/invitations/verify: what the accept page shows. */
export const invitationPreviewSchema = z
  .object({
    email: z.email(),
    name: z.string().nullable(),
    invitedBy: z.string().describe("Inviter's name"),
    expiresAt: isoDateTimeSchema,
  })
  .meta({ id: 'InvitationPreview' });
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;
