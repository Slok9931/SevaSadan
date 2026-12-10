import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrevoEmailSender, ResendEmailSender } from './email-sender';

const sender = { name: 'SevaSadan', address: 'no-reply@example.com' };
const message = { to: 'pilgrim@example.com', subject: 'Code', text: 'Your code is 123456' };

afterEach(() => vi.restoreAllMocks());

function mockFetch(status = 200) {
  const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status }));
  return spy;
}

describe('BrevoEmailSender', () => {
  it('posts the message with the API key header', async () => {
    const spy = mockFetch();
    await new BrevoEmailSender('brevo-key', sender).send(message);

    const [url, init] = spy.mock.calls[0]!;
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect((init!.headers as Record<string, string>)['api-key']).toBe('brevo-key');
    expect(JSON.parse(init!.body as string)).toMatchObject({
      sender: { name: 'SevaSadan', email: 'no-reply@example.com' },
      to: [{ email: 'pilgrim@example.com' }],
      textContent: 'Your code is 123456',
    });
  });

  it('fails without leaking the response body', async () => {
    mockFetch(401);
    await expect(new BrevoEmailSender('bad', sender).send(message)).rejects.toThrow(/status 401/);
  });
});

describe('ResendEmailSender', () => {
  it('posts the message with a bearer token', async () => {
    const spy = mockFetch();
    await new ResendEmailSender('re_key', sender).send(message);

    const [url, init] = spy.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer re_key');
    expect(JSON.parse(init!.body as string)).toMatchObject({
      from: 'SevaSadan <no-reply@example.com>',
      to: ['pilgrim@example.com'],
    });
  });
});
