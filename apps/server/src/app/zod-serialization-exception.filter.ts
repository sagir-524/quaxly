import { ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ZodSerializationException } from 'nestjs-zod';
import { ZodError } from 'zod';

/**
 * A response that doesn't match its @ZodResponse schema is a server bug:
 * log the Zod issues, then let Nest answer with the usual 500.
 */
@Catch(HttpException)
export class ZodSerializationExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(ZodSerializationExceptionFilter.name);

  override catch(exception: HttpException, host: ArgumentsHost) {
    if (exception instanceof ZodSerializationException) {
      const zodError = exception.getZodError();
      if (zodError instanceof ZodError) {
        this.logger.error(`Response serialization failed: ${zodError.message}`);
      }
    }
    super.catch(exception, host);
  }
}
