import { addDays, todayInIndia } from '@sevasadan/shared';
import type { AppConfig } from '../../config/app-config.schema';
import { logger } from '../../lib/logger';
import type { BookingRepository, InventoryRepository } from '../bookings/booking.ports';
import type { BookingService } from '../bookings/booking.service';

export interface MaintenanceTask {
  name: string;
  /** Returns how many records it changed or removed. */
  run: () => Promise<number>;
}

export interface MaintenanceReport {
  name: string;
  affected: number;
  error?: string;
}

/** Runs each task in turn. One failing task never stops the others. */
export function createMaintenanceService(tasks: MaintenanceTask[]) {
  return {
    async run(): Promise<MaintenanceReport[]> {
      const reports: MaintenanceReport[] = [];
      for (const task of tasks) {
        try {
          const affected = await task.run();
          logger.info({ task: task.name, affected }, 'Maintenance task finished');
          reports.push({ name: task.name, affected });
        } catch (error) {
          logger.error({ err: error, task: task.name }, 'Maintenance task failed');
          reports.push({ name: task.name, affected: 0, error: 'failed' });
        }
      }
      return reports;
    },
  };
}

export type MaintenanceService = ReturnType<typeof createMaintenanceService>;

interface TaskDeps {
  bookings: BookingRepository;
  inventory: InventoryRepository;
  bookingService: BookingService;
  booking: AppConfig['booking'];
  retention: AppConfig['retention'];
  now?: () => Date;
}

/** Confirmed bookings whose guests never arrived are released so the space can be used again. */
export function noShowTask({
  bookings,
  bookingService,
  booking,
  now = () => new Date(),
}: TaskDeps): MaintenanceTask {
  return {
    name: 'mark-no-shows',
    async run() {
      const cutoff = addDays(todayInIndia(now()), -booking.noShowAfterDays);
      const overdue = await bookings.findConfirmedArrivingBefore(cutoff);
      let marked = 0;
      for (const record of overdue) {
        try {
          await bookingService.markNoShow(record.id);
          marked += 1;
        } catch {
          // Someone checked the guest in or cancelled it meanwhile. Nothing to do.
        }
      }
      return marked;
    },
  };
}

/** Deletes stay records older than the retention period to keep the free database small. */
export function purgeStaysTask({
  bookings,
  inventory,
  retention,
  now = () => new Date(),
}: TaskDeps): MaintenanceTask {
  return {
    name: 'purge-old-stays',
    async run() {
      const cutoff = addDays(todayInIndia(now()), -365 * retention.dataRetentionYears);
      const removedBookings = await bookings.deleteDepartedBefore(cutoff);
      const removedNights = await inventory.deleteBefore(cutoff);
      return removedBookings + removedNights;
    },
  };
}

/** Runs the tasks shortly after start-up and then every few hours. */
export function startMaintenanceScheduler(
  run: () => Promise<unknown>,
  intervalMs = 6 * 60 * 60 * 1000,
): void {
  const safeRun = () => {
    run().catch((error) => logger.error({ err: error }, 'Scheduled maintenance failed'));
  };
  setTimeout(safeRun, 60_000).unref();
  setInterval(safeRun, intervalMs).unref();
}
