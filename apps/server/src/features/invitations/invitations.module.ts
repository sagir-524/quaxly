import { Module } from '@nestjs/common';
import { MailModule } from '../../core/mail';
import { AuthModule } from '../auth';
import { AuthzModule } from '../authz';
import { NotificationsModule } from '../notifications';
import { RolesModule } from '../roles';
import { InvitationMail } from './invitation.mail';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';

@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    AuthzModule,
    RolesModule,
    MailModule.forFeature([InvitationMail]),
  ],
  controllers: [InvitationsController],
  providers: [InvitationsService],
})
export class InvitationsModule {}
