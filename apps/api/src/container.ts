import type { Env } from './config/env';
import { appConfig } from './config/app.config';
import type { AppConfig } from './config/app-config.schema';
import { createEmailSender } from './lib/email/create-email-sender';
import {
  MongoCodeRepository,
  MongoRefreshTokenRepository,
  MongoUserRepository,
} from './modules/auth/auth.mongo';
import { createAuthService, type AuthService } from './modules/auth/auth.service';
import { GoogleIdTokenVerifier } from './modules/auth/google-verifier';
import { createTokenService, type TokenService } from './modules/auth/token.service';
import { MongoPremisesRepository, MongoRoomRepository } from './modules/premises/premises.mongo';
import { createPremisesService, type PremisesService } from './modules/premises/premises.service';

/** Everything the routes need, assembled in one place so tests can swap in fakes. */
export interface Container {
  tokens: TokenService;
  auth: AuthService;
  premises: PremisesService;
}

export function assertSupportedVerification(config: AppConfig): void {
  if (config.verification.phoneCodeDelivery !== 'email') {
    throw new Error(
      `verification.phoneCodeDelivery is "${config.verification.phoneCodeDelivery}", but only "email" is available. ` +
        'SMS and WhatsApp delivery need a provider to be connected first.',
    );
  }
}

export function buildContainer(env: Env, config: AppConfig = appConfig): Container {
  assertSupportedVerification(config);

  const tokens = createTokenService(env.JWT_ACCESS_SECRET);
  const auth = createAuthService({
    users: new MongoUserRepository(),
    refreshTokens: new MongoRefreshTokenRepository(),
    codes: new MongoCodeRepository(),
    tokens,
    emailSender: createEmailSender(env),
    google: env.GOOGLE_CLIENT_ID ? new GoogleIdTokenVerifier(env.GOOGLE_CLIENT_ID) : null,
    staffEmails: config.staffEmails,
    otpSecret: env.OTP_SECRET,
  });
  const premises = createPremisesService({
    premises: new MongoPremisesRepository(),
    rooms: new MongoRoomRepository(),
  });

  return { tokens, auth, premises };
}
