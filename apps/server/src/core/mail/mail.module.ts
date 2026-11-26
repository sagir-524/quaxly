import { BullModule } from '@nestjs/bullmq';
import { DynamicModule, Module } from '@nestjs/common';
import { MailModule as NestMailModule, SmtpTransport } from '@nestjs/mail';
import { AppConfigService } from '../config';
import { MAIL_QUEUE } from './mail.constants';
import { MailProcessor } from './mail.processor';
import { MailRegistry } from './mail.registry';
import { MailService } from './mail.service';
import type { MailClass } from './mail.types';

@Module({})
class MailFeatureModule {}

/**
 * Background mail: `MailService.enqueue()` puts a job on the BullMQ `mail` queue (retried
 * with backoff), and `MailProcessor` renders the mail class and sends it over SMTP.
 *
 *   AppModule:      MailModule.forRoot()                 (once; needs QueueModule)
 *   Feature module: MailModule.forFeature([WelcomeMail])  (registers its mail classes)
 */
@Module({})
export class MailModule {
  static forRoot(): DynamicModule {
    return {
      module: MailModule,
      global: true,
      imports: [
        NestMailModule.forRootAsync({
          inject: [AppConfigService],
          useFactory: (config: AppConfigService) => ({
            transport: new SmtpTransport({
              url: config.get('SMTP_URL'),
              pool: true,
            }),
            from: config.get('MAIL_FROM'),
            // BullMQ owns retries (persistent, survives restarts).
            retry: false,
          }),
        }),
        BullModule.registerQueue({
          name: MAIL_QUEUE,
          defaultJobOptions: {
            attempts: 5,
            backoff: { type: 'exponential', delay: 5_000 },
            removeOnComplete: 1_000,
            removeOnFail: 5_000,
          },
        }),
      ],
      providers: [MailRegistry, MailService, MailProcessor],
      exports: [MailService, MailRegistry],
    };
  }

  static forFeature(mails: MailClass[]): DynamicModule {
    return {
      module: MailFeatureModule,
      providers: [
        ...mails,
        {
          provide: Symbol('MAIL_FEATURE_REGISTRATION'),
          inject: [MailRegistry],
          useFactory: (registry: MailRegistry) => {
            mails.forEach((mail) => registry.register(mail));
            return true;
          },
        },
      ],
      exports: mails,
    };
  }
}
