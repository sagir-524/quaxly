import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { type Mailable, Mailer } from '@nestjs/mail';
import { Job } from 'bullmq';
import { MAIL_QUEUE } from './mail.constants';
import { MailRegistry } from './mail.registry';
import type { MailClass, MailJobData } from './mail.types';

@Processor(MAIL_QUEUE, { concurrency: 5 })
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(
    private readonly mailer: Mailer,
    private readonly registry: MailRegistry,
  ) {
    super();
  }

  async process(job: Job<MailJobData>): Promise<void> {
    const mail = this.registry.get(job.name);
    if (!mail) throw new Error(`Unknown mail "${job.name}"`);

    // The job's data was type-checked against this mail class when it was enqueued.
    const result = await this.mailer.send(
      mail as MailClass<Mailable<unknown>>,
      {
        to: job.data.to,
        data: job.data.data,
        // Same Message-ID on every retry of this job, so receivers can drop duplicates.
        idempotencyKey: `mail-${job.id}`,
      },
    );
    this.logger.log(
      {
        jobId: job.id,
        mail: job.name,
        reqId: job.data.reqId,
        messageId: result.messageId,
        attempt: job.attemptsMade + 1,
      },
      'Mail sent',
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<MailJobData> | undefined, err: Error) {
    this.logger.error(
      {
        jobId: job?.id,
        mail: job?.name,
        reqId: job?.data.reqId,
        attempt: job?.attemptsMade,
        err,
      },
      'Mail delivery failed',
    );
  }
}
