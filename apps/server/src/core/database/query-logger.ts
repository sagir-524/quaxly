import { AsyncResource } from 'node:async_hooks';
import { performance } from 'node:perf_hooks';
import { Logger } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';

const logger = new Logger('SQL');

type QueryConfig = { text?: string; values?: unknown };

/** `client.query` accepts (text, values?, cb?) or (config, values?, cb?); find the SQL and its params. */
function describe(args: unknown[]): string {
  const [first, second] = args;
  const text =
    typeof first === 'string'
      ? first
      : ((first as QueryConfig)?.text ?? String(first));
  const values = Array.isArray(second)
    ? second
    : typeof first === 'object' && Array.isArray((first as QueryConfig)?.values)
      ? ((first as QueryConfig).values as unknown[])
      : [];
  return values.length ? `${text} -- params: ${JSON.stringify(values)}` : text;
}

function log(args: unknown[], start: number, err?: Error): void {
  const ms = `${(performance.now() - start).toFixed(1)}ms`;
  const timing = err ? `${ms}, failed: ${err.message}` : ms;
  logger.debug(`(${timing}) ${describe(args)}`);
}

/**
 * Logs every query run on the pool, with its params and execution time, at `debug` level through
 * Nest's logger, so each line goes through pino and carries the current request's `reqId`.
 *
 * Wraps `client.query` on each new pooled connection, which covers `pool.query` (callback form)
 * and transactions (promise form) alike. Only enabled in development (see DatabaseModule), because
 * params can hold sensitive values such as password hashes and tokens.
 */
export function logPoolQueries(pool: Pool): void {
  pool.on('connect', (client: PoolClient) => {
    const query = client.query.bind(client) as (...args: unknown[]) => unknown;

    client.query = ((...args: unknown[]) => {
      const start = performance.now();
      const last = args.length - 1;
      const callback = args[last];

      // Callback form, used by `pool.query`. pg invokes the callback from its socket handler, so
      // bind it to the caller's async context to keep the request's `reqId` on the log line.
      if (typeof callback === 'function') {
        const wrapped = [...args];
        wrapped[last] = AsyncResource.bind(
          (err: Error | undefined, ...rest: unknown[]) => {
            log(args, start, err ?? undefined);
            return callback(err, ...rest);
          },
        );
        return query(...wrapped);
      }

      const result = query(...args);
      if (typeof (result as Promise<unknown>)?.then === 'function') {
        (result as Promise<unknown>).then(
          () => log(args, start),
          (err: Error) => log(args, start, err),
        );
      } else {
        // Streaming (Submittable) form: nothing to time.
        logger.debug(describe(args));
      }
      return result;
    }) as PoolClient['query'];
  });
}
