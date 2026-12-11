# Step 4: Reception desk and maintenance

**Goal:** let reception run the day, and keep the free database tidy without anyone doing it by hand.

## What was built

### Reception desk (`/desk`)

- **Find a guest** by scanning or typing the booking reference, a pass code (`SS-ABC234.CODE`), the end of
  a phone number, or part of a name. A USB or phone scanner that types the code works.
- **Arriving today** and **Staying now** lists, refreshed every minute, for the chosen premises.
- **Check in:** choose the rooms (rooms in use or out of service cannot be chosen). Two people cannot
  be placed in the same room, even at the same moment.
- **Check out** frees the rooms and any nights that have not started, so the space can be booked again.
- **Cancel** and **did not arrive** for staff with permission.
- **Walk-in:** a guest with no booking is registered and placed in rooms in one step. If anything fails
  part way, everything is undone.
- **Room board** shows free, in-use and out-of-service rooms.
- Reception never sees the secret pass code or Aadhaar details.

### Maintenance (runs by itself)

- **No-shows:** a confirmed booking is marked "did not arrive" once its arrival date is more than the
  configured number of days in the past, and its nights are freed.
- **Two-year deletion:** stays and night records older than `retention.dataRetentionYears` are deleted.
- Runs shortly after start and every 6 hours. Can also be triggered from outside with
  `POST /api/v1/internal/maintenance` and the header `X-Maintenance-Token`, only when
  `MAINTENANCE_TOKEN` is set. Each task is safe to repeat, and one failing task does not stop the others.
- A room that is in use cannot be deleted.

## How it was checked

- Tests cover check-in, double room use, early check-out freeing nights, walk-in rollback, search,
  permissions on every desk route, the no-show timing, retention and the maintenance token.
- Not checked: the desk screens in a browser, and a real database.
