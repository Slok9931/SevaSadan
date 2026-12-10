import type { Premises, PremisesInput, Room, RoomValues } from '@sevasadan/shared';

export interface PremisesRepository {
  list(options: { activeOnly: boolean }): Promise<Premises[]>;
  findById(id: string): Promise<Premises | null>;
  create(input: PremisesInput): Promise<Premises>;
  update(id: string, input: PremisesInput): Promise<Premises | null>;
}

export interface RoomRepository {
  listByPremises(premisesId: string): Promise<Room[]>;
  /** Throws a conflict error when the room number is already used in the premises. */
  create(premisesId: string, input: RoomValues): Promise<Room>;
  /** Throws a conflict error when the new room number is already used in the premises. */
  update(premisesId: string, roomId: string, input: RoomValues): Promise<Room | null>;
  delete(premisesId: string, roomId: string): Promise<boolean>;
}
