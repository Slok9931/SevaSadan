import type { Role } from '@sevasadan/shared';
import { createApp } from '../src/app';
import type { Container } from '../src/container';
import { createAuthService } from '../src/modules/auth/auth.service';
import { createTokenService } from '../src/modules/auth/token.service';
import { createAuditService } from '../src/modules/audit/audit.service';
import { createDonationService } from '../src/modules/donations/donation.service';
import { createBookingService } from '../src/modules/bookings/booking.service';
import {
  createMaintenanceService,
  noShowTask,
  purgeStaysTask,
} from '../src/modules/maintenance/maintenance.service';
import { createPremisesService } from '../src/modules/premises/premises.service';
import {
  FakeAuditRepository,
  FakeBookingRepository,
  FakeCodeRepository,
  FakeCounterRepository,
  FakeDonationRepository,
  FakeEmailSender,
  FakePaymentGateway,
  FakeGoogleVerifier,
  FakeInventoryRepository,
  FakePremisesRepository,
  FakeRefreshTokenRepository,
  FakeRoomRepository,
  FakeUserRepository,
} from './fakes';

export const TEST_STAFF_EMAILS = {
  SUPER_ADMIN: ['owner@example.com'],
  TRUST_ADMIN: ['trustee@example.com'],
  RECEPTIONIST: ['desk@example.com'],
};

/** The app wired with in-memory repositories, so route tests need no database. */
export const TEST_BOOKING_LIMITS = {
  maxNights: 7,
  maxAdvanceDays: 120,
  maxPeoplePerBooking: 30,
  maxUpcomingBookingsPerPilgrim: 3,
  noShowAfterDays: 1,
};

/** Fixed clock so booking tests do not depend on the day they run. */
export const TEST_NOW = new Date('2026-12-10T06:00:00Z'); // 11:30 on 10 December in India

export const TEST_DONATION_CONFIG = {
  minimumAmountInr: 10,
  suggestedAmountsInr: [101, 501],
  organisation: {
    legalName: 'Bihari Ji Mitra Mandal',
    address: 'Temple Road',
    registrationNumber: 'REG-123',
    pan: '',
    section80G: '',
  },
  receiptPrefix: 'SS',
};

export function buildTestApp(options: { now?: Date; donationsEnabled?: boolean } = {}) {
  let clock = options.now ?? TEST_NOW;
  const now = () => clock;
  const emailSender = new FakeEmailSender();
  const users = new FakeUserRepository();
  const tokens = createTokenService(process.env.JWT_ACCESS_SECRET ?? '');
  const auth = createAuthService({
    users,
    refreshTokens: new FakeRefreshTokenRepository(),
    codes: new FakeCodeRepository(now),
    emailSender,
    google: new FakeGoogleVerifier({
      'desk-credential-0000000000': {
        email: 'desk@example.com',
        emailVerified: true,
        name: 'Desk',
        subject: 'g2',
      },
      'stranger-credential-00000000': {
        email: 'stranger@example.com',
        emailVerified: true,
        name: 'Stranger',
        subject: 'g3',
      },
    }),
    tokens,
    staffEmails: TEST_STAFF_EMAILS,
    otpSecret: process.env.OTP_SECRET ?? '',
    generateCode: () => '123456',
  });
  const premisesRepository = new FakePremisesRepository();
  const roomRepository = new FakeRoomRepository();
  const bookingRepository = new FakeBookingRepository();
  const inventory = new FakeInventoryRepository();
  let counter = 0;
  const premises = createPremisesService({ premises: premisesRepository, rooms: roomRepository });
  const bookings = createBookingService({
    bookings: bookingRepository,
    inventory,
    premises: premisesRepository,
    rooms: roomRepository,
    users,
    emailSender,
    limits: TEST_BOOKING_LIMITS,
    idHashSecret: process.env.ID_HASH_SECRET ?? '',
    webBaseUrl: 'https://sevasadan.test',
    now,
    generateReference: () => `SS-TEST${String((counter += 1)).padStart(2, '0')}`,
    generatePassCode: () => `CODE${String(counter).padStart(6, '0')}`,
  });
  const donationRepository = new FakeDonationRepository(now);
  const gateway = new FakePaymentGateway();
  const donations = createDonationService({
    donations: donationRepository,
    counters: new FakeCounterRepository(),
    gateway: options.donationsEnabled === false ? null : gateway,
    keyId: 'rzp_test_key',
    emailSender,
    config: TEST_DONATION_CONFIG,
    webBaseUrl: 'https://sevasadan.test',
    now,
  });
  const taskDeps = {
    bookings: bookingRepository,
    inventory,
    bookingService: bookings,
    booking: TEST_BOOKING_LIMITS,
    retention: { dataRetentionYears: 2, deleteDonationsAfterRetention: false },
    now,
  };
  const maintenance = createMaintenanceService([noShowTask(taskDeps), purgeStaysTask(taskDeps)]);
  const auditRepository = new FakeAuditRepository();
  const audit = createAuditService({ audit: auditRepository, users });
  const container: Container = { tokens, auth, premises, bookings, maintenance, donations, audit };

  return {
    app: createApp(container),
    users,
    premisesRepository,
    roomRepository,
    bookingRepository,
    inventory,
    bookings,
    maintenance,
    donations,
    auditRepository,
    donationRepository,
    gateway,
    setNow: (date: Date) => {
      clock = date;
    },
    emailSender,
    /** Adds a premises with the given rooms straight into the in-memory store. */
    async seedPremises(
      rooms: { number: string; capacity: number; type?: 'ROOM' | 'DORMITORY' | 'HALL' }[],
    ) {
      const premises = await premisesRepository.create({
        name: { en: 'Main Guest House', hi: 'मुख्य अतिथि गृह' },
        address: { en: 'Temple Road', hi: 'मंदिर मार्ग' },
        isActive: true,
      });
      const created = [];
      for (const room of rooms) {
        created.push(
          await roomRepository.create(premises.id, {
            number: room.number,
            type: room.type ?? 'ROOM',
            capacity: room.capacity,
            status: 'AVAILABLE',
          }),
        );
      }
      return { premises, rooms: created };
    },
    /** A pilgrim account plus the Authorization header to act as them. */
    async pilgrim(email = 'ramesh@example.com', name = 'Ramesh Kumar') {
      const user = await users.upsertPilgrim({ email, name, phone: '+919876543210' });
      const header = `Bearer ${await tokens.signAccessToken({ userId: user.id, role: 'PILGRIM' })}`;
      return { user, header };
    },
    /** A staff account that exists in the user store (so audit entries can show their name). */
    async staffUser(role: 'RECEPTIONIST' | 'TRUST_ADMIN' | 'SUPER_ADMIN', name: string) {
      const user = await users.upsertStaff({
        email: `${role.toLowerCase()}@example.com`,
        name,
        googleSub: `google-${role}`,
        role,
      });
      return `Bearer ${await tokens.signAccessToken({ userId: user.id, role })}`;
    },
    /** An Authorization header for a staff member with the given role. */
    async staff(role: 'RECEPTIONIST' | 'TRUST_ADMIN' | 'SUPER_ADMIN') {
      return `Bearer ${await tokens.signAccessToken({ userId: `staff-${role}`, role })}`;
    },
    /** An Authorization header for a user with the given role. */
    async bearer(role: Role) {
      return `Bearer ${await tokens.signAccessToken({ userId: `test-${role}`, role })}`;
    },
  };
}
