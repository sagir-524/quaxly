import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';
import { Queue } from 'bullmq';
import { MAIL_QUEUE } from './mail.constants';
import { MailRegistry } from './mail.registry';
import type { MailClass, MailDataOf, MailJobData } from './mail.types';

/** Queues mail for background delivery (see MailProcessor). Never sends inline. */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @InjectQueue(MAIL_QUEUE) private readonly queue: Queue<MailJobData>,
    private readonly registry: MailRegistry,
  ) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async enqueue<M extends Mailable<any>>(
    mail: MailClass<M>,
    to: string,
    data: MailDataOf<M>,
    opts: { reqId?: string } = {},
  ): Promise<void> {
    if (this.registry.get(mail.name) !== mail) {
      throw new Error(
        `Mail "${mail.name}" is not registered — add it to MailModule.forFeature([...])`,
      );
    }
    const job = await this.queue.add(mail.name, {
      to,
      data,
      reqId: opts.reqId,
    });
    this.logger.log({ jobId: job.id, mail: mail.name }, 'Mail queued');
  }
}
