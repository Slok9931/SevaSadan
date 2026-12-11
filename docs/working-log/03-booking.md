# Step 3: Pre-booking

**Goal:** pilgrims pre-book a stay and are confirmed instantly. The system never gives the same
space to two groups, and a QR pass is emailed.

## What was built

- **Instant confirmation.** A booking is confirmed straight away when there is space on every night
  of the stay. No approval and no lottery.
- **No double allocation.** Each premises has a counter per night of how many people are booked.
  Taking space is a single database step that checks the free space and adds the people together, so
  two people cannot take the last space. If any night is full, the nights already taken are given
  back. A test starts 12 bookings at the same moment for space that fits only 4 groups and checks that
  exactly 4 succeed.
- **Capacity** is the total capacity of the rooms marked available at the premises, so putting a room
  out of service reduces what can be booked.
- **Limits you can edit** in `app.config.ts` (`booking`): longest stay (7 nights), how far ahead
  (120 days), people per booking (30), upcoming bookings per pilgrim (3) and the no-show delay.
- **Aadhaar (optional, format only).** The checksum is checked. Only the last four digits and a keyed
  hash are stored, never the full number.
- **The pass.** The confirmation email links to a pass page with a QR code. The link carries a
  secret code, so the page works without signing in and cannot be guessed. The QR is drawn in the
  browser.
- **Availability** is public, so the booking form can show how many people fit before submitting.
- **Cancelling** frees every night that has not passed. Only the owner can cancel their own booking.
- **Pilgrim screens:** `/book` (live availability), `/pass/:reference`, `/my-bookings`.
- Sign-in sends visitors back to the page they wanted. All text is in English and Hindi.

## A bug found by a test

The router for pilgrim bookings required sign-in for every address under `/api/v1`, which would have
blocked public routes added after it. It now checks sign-in per route.

## Dates

Stay dates are plain calendar dates in Indian time, so a date never shifts with the server's time zone.
