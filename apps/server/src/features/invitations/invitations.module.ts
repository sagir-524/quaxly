import { Module } from '@nestjs/common';
import { MailModule } from '../../core/mail';
import { AuthModule } from '../auth';
import { InvitationMail } from './invitation.mail';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';

@Module({
  imports: [AuthModule, MailModule.forFeature([InvitationMail])],
  controllers: [InvitationsController],
  providers: [InvitationsService],
})
export class InvitationsModule {}
