import { Injectable } from '@nestjs/common';
import type { MailClass } from './mail.types';

/**
 * Mail classes that can be queued, by name. Job data in Redis references a mail by
 * name, so the worker can find the class again. Filled by `MailModule.forFeature()`.
 */
@Injectable()
export class MailRegistry {
  private readonly mails = new Map<string, MailClass>();

  register(mail: MailClass): void {
    const existing = this.mails.get(mail.name);
    if (existing && existing !== mail) {
      throw new Error(`Two different mail classes are named "${mail.name}"`);
    }
    this.mails.set(mail.name, mail);
  }

  get(name: string): MailClass | undefined {
    return this.mails.get(name);
  }
}
