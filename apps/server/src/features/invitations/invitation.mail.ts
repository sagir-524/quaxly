import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';

export interface InvitationMailData {
  inviterName: string;
  inviteeName?: string | null;
  acceptUrl: string;
  /** ISO timestamp. */
  expiresAt: string;
}

@Injectable()
export class InvitationMail implements Mailable<InvitationMailData> {
  render(data: InvitationMailData): MailContent {
    const expires = new Date(data.expiresAt).toUTCString();
    const greeting = data.inviteeName ? `Hi ${data.inviteeName},` : 'Hi,';
    return {
      subject: `${data.inviterName} invited you to Quaxly`,
      html: html`
        <p>${greeting}</p>
        <p>
          ${data.inviterName} has invited you to join <strong>Quaxly</strong>.
        </p>
        <p>
          <a href="${data.acceptUrl}"
            >Accept the invitation and set your password</a
          >
        </p>
        <p>
          This link expires on ${expires}. If you weren't expecting it, you can
          ignore this email.
        </p>
      `,
      text: [
        greeting,
        '',
        `${data.inviterName} has invited you to join Quaxly.`,
        '',
        `Accept the invitation and set your password: ${data.acceptUrl}`,
        '',
        `This link expires on ${expires}. If you weren't expecting it, you can ignore this email.`,
      ].join('\n'),
    };
  }
}
