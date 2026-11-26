import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { emailSchema } from '../auth/auth.dto';

const nameSchema = z.string().trim().min(1).max(100);
const tokenSchema = z.string().min(20).max(128);

export const createInvitationSchema = z
  .object({
    email: emailSchema,
    name: nameSchema
      .optional()
      .describe('Suggested display name for the invitee'),
  })
  .meta({ id: 'CreateInvitationRequest' });
export class CreateInvitationDto extends createZodDto(createInvitationSchema) {}

export const verifyInvitationSchema = z
  .object({ token: tokenSchema })
  .meta({ id: 'VerifyInvitationRequest' });
export class VerifyInvitationDto extends createZodDto(verifyInvitationSchema) {}

export const acceptInvitationSchema = z
  .object({
    token: tokenSchema,
    name: nameSchema,
    password: z
      .string()
      .min(12, 'Password must be at least 12 characters')
      .max(256),
  })
  .meta({ id: 'AcceptInvitationRequest' });
export class AcceptInvitationDto extends createZodDto(acceptInvitationSchema) {}

export const invitationStatusSchema = z.enum([
  'pending',
  'accepted',
  'revoked',
  'expired',
]);
export type InvitationStatus = z.infer<typeof invitationStatusSchema>;

export const listInvitationsQuerySchema = z
  .object({ status: invitationStatusSchema.optional() })
  .meta({ id: 'ListInvitationsQuery' });
export class ListInvitationsQueryDto extends createZodDto(
  listInvitationsQuerySchema,
) {}

const userRefSchema = z
  .object({ id: z.uuid(), name: z.string(), email: z.email() })
  .meta({ id: 'UserRef' });

export const invitationSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    name: z.string().nullable(),
    status: invitationStatusSchema,
    expiresAt: z.iso.datetime(),
    createdAt: z.iso.datetime(),
    invitedBy: userRefSchema,
    acceptedBy: userRefSchema.nullable(),
    acceptedAt: z.iso.datetime().nullable(),
    revokedBy: userRefSchema.nullable(),
    revokedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'Invitation' });
export class InvitationDto extends createZodDto(invitationSchema) {}
export class InvitationListDto extends createZodDto(
  z.array(invitationSchema).meta({ id: 'InvitationList' }),
) {}

export const invitationPreviewSchema = z
  .object({
    email: z.email(),
    name: z.string().nullable(),
    invitedBy: z.string().describe("Inviter's name"),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'InvitationPreview' });
export class InvitationPreviewDto extends createZodDto(
  invitationPreviewSchema,
) {}
