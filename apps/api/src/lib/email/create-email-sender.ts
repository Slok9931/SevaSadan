import type { Env } from '../../config/env';
import {
  BrevoEmailSender,
  ConsoleEmailSender,
  ResendEmailSender,
  type EmailSender,
} from './email-sender';

export function createEmailSender(env: Env): EmailSender {
  const sender = { name: env.EMAIL_FROM_NAME, address: env.EMAIL_FROM_ADDRESS };
  switch (env.EMAIL_PROVIDER) {
    case 'brevo':
      return new BrevoEmailSender(env.BREVO_API_KEY ?? '', sender);
    case 'resend':
      return new ResendEmailSender(env.RESEND_API_KEY ?? '', sender);
    default:
      return new ConsoleEmailSender();
  }
}
