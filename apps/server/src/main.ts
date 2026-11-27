import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app/app.module';
import { AppConfigService } from './core/config';
import { RedisIoAdapter } from './core/realtime';
import { REDIS } from './core/redis';
import { OPENAPI_DOCS_PATH, setupOpenApi } from './openapi';
import { REALTIME_PATH } from '@quaxly/shared';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(PinoLogger));
  app.use(cookieParser());
  const config = app.get(AppConfigService);

  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);
  app.enableShutdownHooks();

  // Socket.IO over Redis pub/sub, so realtime events reach clients on any instance.
  const wsAdapter = new RedisIoAdapter(app, { path: REALTIME_PATH });
  await wsAdapter.connectToRedis(app.get(REDIS));
  app.useWebSocketAdapter(wsAdapter);

  if (config.get('OPENAPI_ENABLED')) {
    setupOpenApi(app);
  }

  const port = config.get('PORT');
  await app.listen(port);
  // Set when Nx waits for this server to be ready
  if (process.env.NX_READY_SIGNAL_SOCKET) {
    try {
      // Function keeps TypeScript and bundlers from rewriting or bundling the import
      const load = new Function('s', 'return import(s)') as (
        s: string,
      ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
      (await load('@nx/js/ready-signal')).emitReadySignal(app.getHttpServer());
    } catch {
      // @nx/js isn't installed
    }
  }
  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
  if (config.get('OPENAPI_ENABLED')) {
    Logger.log(`📚 API docs: http://localhost:${port}/${OPENAPI_DOCS_PATH}`);
  }
}

bootstrap();
