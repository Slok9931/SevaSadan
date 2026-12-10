import { logger } from '../logger';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Anything that can deliver an email. Implementations are interchangeable. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export interface Sender {
  name: string;
  address: string;
}

const REQUEST_TIMEOUT_MS = 15_000;

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  label: string,
) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    // The response body is not logged: providers sometimes echo the recipient address.
    throw new Error(`${label} rejected the email with status ${response.status}`);
  }
}

/** Development only: prints the message instead of sending it. */
export class ConsoleEmailSender implements EmailSender {
  async send(message: EmailMessage): Promise<void> {
    logger.info({ subject: message.subject, text: message.text }, 'Email (console provider)');
  }
}

export class BrevoEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly sender: Sender,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    await postJson(
      'https://api.brevo.com/v3/smtp/email',
      { 'api-key': this.apiKey },
      {
        sender: { name: this.sender.name, email: this.sender.address },
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
      },
      'Brevo',
    );
  }
}

export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly sender: Sender,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    await postJson(
      'https://api.resend.com/emails',
      { Authorization: `Bearer ${this.apiKey}` },
      {
        from: `${this.sender.name} <${this.sender.address}>`,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      },
      'Resend',
    );
  }
}
