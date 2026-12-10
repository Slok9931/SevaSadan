import { OAuth2Client } from 'google-auth-library';
import { errors } from '../../lib/errors';
import type { GoogleIdentity, GoogleVerifier } from './auth.ports';

/** Checks the ID token that Google sign-in gives the browser. */
export class GoogleIdTokenVerifier implements GoogleVerifier {
  private readonly client = new OAuth2Client();

  constructor(private readonly clientId: string) {}

  async verify(credential: string): Promise<GoogleIdentity> {
    try {
      const ticket = await this.client.verifyIdToken({
        idToken: credential,
        audience: this.clientId,
      });
      const payload = ticket.getPayload();
      if (!payload?.email || !payload.sub) throw new Error('Incomplete Google profile');
      return {
        email: payload.email,
        emailVerified: payload.email_verified === true,
        name: payload.name ?? payload.email,
        subject: payload.sub,
      };
    } catch {
      throw errors.unauthorized('Google sign-in could not be verified. Please try again');
    }
  }
}
