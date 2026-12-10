# Step 2: Sign-in, roles and premises

**Goal:** let staff sign in with Google (roles taken from the config file), let pilgrims sign in with
an emailed code, protect the API by role, and give admins screens to create premises and rooms from
the website.

## What was built

### Shared (`feat(shared): …`)

- Zod schemas for sign-in requests and responses, premises and rooms.
- A new `room:read` permission so reception can see rooms but not change them. A test now also
  checks that every permission is listed once.

### API (`feat(api): …`)

- **Staff sign-in:** `POST /api/v1/auth/google` verifies the Google ID token. The role comes from
  the email lists in `app.config.ts`. An unlisted account is refused.
- **Pilgrim sign-in:** `POST /auth/pilgrim/code` emails a 6-digit code (valid 10 minutes, at most
  5 per hour, 60 seconds between requests); `POST /auth/pilgrim/verify` checks it (5 attempts). Codes
  are stored only as keyed hashes.
- **Sessions:** a 15-minute access token and a 30-day refresh token in an `httpOnly` cookie. Each
  refresh token works once. Replaying an old one ends the whole session family. Removing a staff
  email from the config ends that person's sessions at their next refresh.
- **Protection:** `authenticate` and `requirePermission` middleware, a required request header on
  cookie endpoints (blocks cross-site forgery), and a stricter rate limit on sign-in routes.
- **Email providers:** Brevo and Resend over their web APIs, plus a console provider for local work
  that is refused in production.
- **Premises and rooms:** public `GET /premises` (open ones only) and admin routes under `/admin`
  to list, create and edit premises and to add, edit and delete rooms. A duplicate room number in
  the same premises returns 409.
- **Structure:** services depend on small repository interfaces. Production uses MongoDB; tests use
  in-memory versions, so the logic is tested without a database.
- Swagger now documents every endpoint, with a bearer-token security scheme.

### Website (`feat(web): …`)

- **API client** that attaches the access token and, on a 401, signs in again silently once (one
  shared attempt for simultaneous requests) and retries. Covered by tests.
- **Sign-in pages:** `/login` for pilgrims (details, then code) and `/staff` for staff (Google
  button). If the Google client ID is still a placeholder, the page says so instead of failing.
- **Admin area** at `/admin`: list of premises, create and edit form (English and Hindi name and
  address), and a rooms table with add, edit and delete. Reception sees them read-only.
- The home page lists open premises, and the header shows Sign in, Admin and Sign out as appropriate.
- All new text exists in English and Hindi.

## Placeholders for you to fill

| Where                               | What                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| `apps/api/src/config/app.config.ts` | Staff emails per role, WhatsApp number, helpline, support email                              |
| `apps/api/.env`                     | `MONGODB_URI`, `JWT_ACCESS_SECRET`, `OTP_SECRET`, `GOOGLE_CLIENT_ID`, email provider and key |
| `apps/web/.env.local`               | `VITE_GOOGLE_CLIENT_ID`                                                                      |
| `netlify.toml`                      | Your Render API address                                                                      |

## How it was checked

- 91 automated tests pass (shared 31, API 52, web 8). Formatting, lint, theme check, type check and
  builds are clean from a clean install.
- Tests cover role resolution, token signing, one-time codes (expiry, wrong code, lock-out,
  throttling), refresh rotation and replay, the permission matrix on every admin route, validation
  errors, duplicate rooms, the email provider requests, and the web client's silent refresh.
- **Not checked here:** real MongoDB, real Google sign-in, real emails and the browser look. Those
  need your accounts and a browser. The database code is thin and untested against a live database.

## Decisions worth knowing

- **Pilgrim identity is the verified email.** The phone number is saved as contact information and
  shown as unverified. Keying accounts on an unverified phone would let anyone take over someone
  else's number. Switching to phone codes later only needs a provider.
- **Aadhaar:** only the format and checksum are validated (already in the shared package). It is not
  collected yet; it will be asked for during booking.
- **Validation messages** from the shared schemas are in English. Hindi validation messages are a
  planned improvement.
- **Not yet built:** an audit log of admin changes, and blocking deletion of a room that has
  bookings (there are no bookings yet).

## Next step

Step 3: pre-booking. Pilgrims choose premises and dates, the system confirms instantly and prevents
double allocation, issues a QR pass by email, and reception can look up and check in a pass.
