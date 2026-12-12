import type { Env } from './config/env';
import { MongoAuditRepository } from './modules/audit/audit.mongo';
import { createAuditService, type AuditService } from './modules/audit/audit.service';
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
import {
  MongoCounterRepository,
  MongoDonationRepository,
} from './modules/donations/donation.mongo';
import { createDonationService, type DonationService } from './modules/donations/donation.service';
import { RazorpayGateway } from './modules/donations/razorpay.gateway';
import { MongoBookingRepository, MongoInventoryRepository } from './modules/bookings/booking.mongo';
import { createBookingService, type BookingService } from './modules/bookings/booking.service';
import {
  createMaintenanceService,
  donationTasks,
  noShowTask,
  purgeStaysTask,
  type MaintenanceService,
} from './modules/maintenance/maintenance.service';
import { createPremisesService, type PremisesService } from './modules/premises/premises.service';

/** Everything the routes need, assembled in one place so tests can swap in fakes. */
export interface Container {
  tokens: TokenService;
  auth: AuthService;
  premises: PremisesService;
  bookings: BookingService;
  maintenance: MaintenanceService;
  donations: DonationService;
  audit: AuditService;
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
  const users = new MongoUserRepository();
  const emailSender = createEmailSender(env);
  const premisesRepository = new MongoPremisesRepository();
  const roomRepository = new MongoRoomRepository();
  const auth = createAuthService({
    users,
    refreshTokens: new MongoRefreshTokenRepository(),
    codes: new MongoCodeRepository(),
    tokens,
    emailSender,
    google: env.GOOGLE_CLIENT_ID ? new GoogleIdTokenVerifier(env.GOOGLE_CLIENT_ID) : null,
    staffEmails: config.staffEmails,
    otpSecret: env.OTP_SECRET,
  });
  const premises = createPremisesService({ premises: premisesRepository, rooms: roomRepository });
  const bookingRepository = new MongoBookingRepository();
  const inventoryRepository = new MongoInventoryRepository();
  const bookings = createBookingService({
    bookings: bookingRepository,
    inventory: inventoryRepository,
    premises: premisesRepository,
    rooms: roomRepository,
    users,
    emailSender,
    limits: config.booking,
    idHashSecret: env.ID_HASH_SECRET,
    webBaseUrl: env.WEB_BASE_URL.replace(/\/$/, ''),
  });

  const donationRepository = new MongoDonationRepository();
  const donations = createDonationService({
    donations: donationRepository,
    counters: new MongoCounterRepository(),
    gateway:
      env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
        ? new RazorpayGateway(
            env.RAZORPAY_KEY_ID,
            env.RAZORPAY_KEY_SECRET,
            env.RAZORPAY_WEBHOOK_SECRET,
          )
        : null,
    keyId: env.RAZORPAY_KEY_ID,
    emailSender,
    config: config.donation,
    webBaseUrl: env.WEB_BASE_URL.replace(/\/$/, ''),
  });

  const taskDeps = {
    bookings: bookingRepository,
    inventory: inventoryRepository,
    bookingService: bookings,
    booking: config.booking,
    retention: config.retention,
  };
  const maintenance = createMaintenanceService([
    noShowTask(taskDeps),
    purgeStaysTask(taskDeps),
    ...donationTasks({
      donations: donationRepository,
      donationService: donations,
      retention: config.retention,
    }),
  ]);

  const audit = createAuditService({ audit: new MongoAuditRepository(), users });

  return { tokens, auth, premises, bookings, maintenance, donations, audit };
}
