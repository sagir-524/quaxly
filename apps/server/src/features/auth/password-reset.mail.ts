import { Injectable } from '@nestjs/common';
import { html, type Mailable, type MailContent } from '@nestjs/mail';

export interface PasswordResetMailData {
  name: string;
  resetUrl: string;
  /** Link lifetime in minutes. */
  ttlMinutes: number;
}

@Injectable()
export class PasswordResetMail implements Mailable<PasswordResetMailData> {
  render(data: PasswordResetMailData): MailContent {
    const greeting = `Hi ${data.name},`;
    return {
      subject: 'Reset your Quaxly password',
      html: html`
        <p>${greeting}</p>
        <p>
          We received a request to reset the password for your Quaxly account.
        </p>
        <p><a href="${data.resetUrl}">Choose a new password</a></p>
        <p>
          This link expires in ${data.ttlMinutes} minutes and can only be used
          once. If you didn't ask for a reset, you can ignore this email; your
          password won't change.
        </p>
      `,
      text: [
        greeting,
        '',
        'We received a request to reset the password for your Quaxly account.',
        '',
        `Choose a new password: ${data.resetUrl}`,
        '',
        `This link expires in ${data.ttlMinutes} minutes and can only be used once. If you didn't ask for a reset, you can ignore this email; your password won't change.`,
      ].join('\n'),
    };
  }
}
