import { logger } from './logger';

const INTERVAL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Supplementary keep-alive: while the process is awake it requests its own public
 * health endpoint every five minutes. It cannot wake a sleeping server, so an
 * external pinger (see ops/keepalive) is still required.
 */
export function startSelfPing(baseUrl: string | undefined): void {
  if (!baseUrl) return;

  const ping = async () => {
    try {
      const response = await fetch(`${baseUrl}/health`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      logger.debug({ status: response.status }, 'Self-ping completed');
    } catch (error) {
      logger.warn({ err: error }, 'Self-ping failed');
    }
  };

  setInterval(ping, INTERVAL_MS).unref();
}
