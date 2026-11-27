import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigService } from '../config';

export const REQUEST_ID_HEADER = 'x-request-id';
const VALID_REQUEST_ID = /^[\w.-]{1,128}$/;

/** Reuses a well-formed incoming X-Request-Id (e.g. from a proxy), else generates one; echoes it back. */
function genReqId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const id =
    typeof incoming === 'string' && VALID_REQUEST_ID.test(incoming)
      ? incoming
      : randomUUID();
  res.setHeader(REQUEST_ID_HEADER, id);
  return id;
}

/**
 * Structured JSON logging (pretty-printed in development). Each request is logged once on
 * completion as "METHOD url status - Nms". Every log line written while
 * handling a request — including through Nest's `Logger` — carries `reqId`.
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL'),
          genReqId,
          // Bind only `reqId` (not the whole request) to logs written during a request.
          quietReqLogger: true,
          customAttributeKeys: { reqId: 'reqId' },
          autoLogging: {
            ignore: (req) => req.url === '/api/health',
          },
          // e.g. "GET /api/users 200 - 12ms"
          customSuccessMessage: (req, res, responseTime) =>
            `${req.method} ${req.url} ${res.statusCode} - ${responseTime}ms`,
          customErrorMessage: (req, res, err) =>
            `${req.method} ${req.url} ${res.statusCode} - ${err.message}`,
          // In development keep request lines short; production keeps the full req/res objects.
          ...(config.isDevelopment && {
            serializers: { req: () => undefined, res: () => undefined },
          }),
          customLogLevel: (_req, res, err) =>
            err || res.statusCode >= 500
              ? 'error'
              : res.statusCode >= 400
                ? 'warn'
                : 'info',
          redact: {
            paths: [
              'req.headers.cookie',
              'req.headers.authorization',
              'res.headers["set-cookie"]',
              '*.password',
              '*.token',
            ],
            censor: '[redacted]',
          },
          transport: config.isProduction
            ? undefined
            : {
                target: 'pino-pretty',
                options: { singleLine: true, translateTime: 'SYS:HH:MM:ss.l' },
              },
        },
      }),
    }),
  ],
})
export class LoggingModule {}
