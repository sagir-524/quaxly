import {
  acceptInvitationRequestSchema,
  createInvitationRequestSchema,
  declineInvitationRequestSchema,
  invitationListSchema,
  invitationPreviewSchema,
  invitationSchema,
  listInvitationsQuerySchema,
  verifyInvitationRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class CreateInvitationDto extends createZodDto(
  createInvitationRequestSchema,
) {}
export class ListInvitationsQueryDto extends createZodDto(
  listInvitationsQuerySchema,
) {}
export class VerifyInvitationDto extends createZodDto(
  verifyInvitationRequestSchema,
) {}
export class AcceptInvitationDto extends createZodDto(
  acceptInvitationRequestSchema,
) {}
export class DeclineInvitationDto extends createZodDto(
  declineInvitationRequestSchema,
) {}
export class InvitationDto extends createZodDto(invitationSchema) {}
export class InvitationListDto extends createZodDto(invitationListSchema) {}
export class InvitationPreviewDto extends createZodDto(
  invitationPreviewSchema,
) {}
