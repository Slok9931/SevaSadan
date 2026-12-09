/**
 * Free hosting puts the API to sleep when idle. Calling this as soon as the site opens
 * starts it waking up, so it is ready by the time the visitor needs it.
 */
export function wakeServer(): void {
  fetch('/api/v1/health', { cache: 'no-store' }).catch(() => {
    // Ignored on purpose: real requests retry with backoff.
  });
}
