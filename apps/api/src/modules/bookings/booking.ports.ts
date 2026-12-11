import type { Booking, BookingStatus } from '@sevasadan/shared';

/** A booking as stored. The public shape plus fields that never leave the server. */
export interface BookingRecord extends Booking {
  passCode: string;
  pilgrimId?: string;
  aadhaarHash?: string;
}

export interface NewBooking {
  reference: string;
  passCode: string;
  premisesId: string;
  pilgrimId?: string;
  source: Booking['source'];
  leadName: string;
  phone: string;
  email?: string;
  adults: number;
  children: number;
  arrivalDate: string;
  departureDate: string;
  aadhaarLast4?: string;
  aadhaarHash?: string;
}

export interface BookingPatch {
  status: BookingStatus;
  roomIds?: string[];
  roomNumbers?: string[];
  checkedInAt?: Date;
  checkedOutAt?: Date;
  cancelledAt?: Date;
}

export interface BookingFilter {
  premisesId?: string;
  statuses?: BookingStatus[];
  arrivalDate?: string;
  /** Matches a reference prefix, the end of a phone number, or part of a name. */
  q?: string;
  limit: number;
}

export interface BookingRepository {
  /** Throws a conflict error when the reference is already taken. */
  create(input: NewBooking): Promise<BookingRecord>;
  findById(id: string): Promise<BookingRecord | null>;
  findByReference(reference: string): Promise<BookingRecord | null>;
  listByPilgrim(pilgrimId: string): Promise<BookingRecord[]>;
  countUpcomingForPilgrim(pilgrimId: string, fromDate: string): Promise<number>;
  search(filter: BookingFilter): Promise<BookingRecord[]>;
  /** Changes the status only if the booking is currently in one of the `from` states. */
  transition(id: string, from: BookingStatus[], patch: BookingPatch): Promise<BookingRecord | null>;
  findConfirmedArrivingBefore(date: string): Promise<BookingRecord[]>;
  deleteDepartedBefore(date: string): Promise<number>;
}

export interface InventoryRepository {
  /** People already booked for each night. Nights with no record count as zero. */
  booked(premisesId: string, nights: string[]): Promise<Record<string, number>>;
  /** All-or-nothing: books the people on every night, or on none when any night is full. */
  reserve(premisesId: string, nights: string[], people: number, capacity: number): Promise<boolean>;
  release(premisesId: string, nights: string[], people: number): Promise<void>;
  deleteBefore(date: string): Promise<number>;
}
