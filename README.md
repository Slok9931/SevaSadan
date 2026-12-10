# सेवासदन · SevaSadan

**बिहारी जी मित्र मंडल** · Bihari Ji Mitra Mandal

A free-stay pre-booking and donation platform for a religious place. Pilgrims book a stay ahead
with their phone number, receive a QR pass and arrive at the reception. There is no room rent and
no GST. Donations are voluntary and come with a receipt.

The site is available in English and Hindi, in maroon and white, and is built to run entirely on
free hosting tiers.

## Status

| Area                                                         | State   |
| ------------------------------------------------------------ | ------- |
| Monorepo, tooling, CI/CD, keep-alive pinger                  | Done    |
| API foundation: config, logging, errors, health, Swagger     | Done    |
| Website shell: theme, English and Hindi, home page           | Done    |
| Staff sign-in with Google, roles from the config file        | Next    |
| Premises and rooms, managed from the website                 | Planned |
| Pre-booking, phone verification, QR pass, reception check-in | Planned |
| Donations with Razorpay and receipts                         | Planned |

The step-by-step history is in [`docs/working-log`](docs/working-log).

## Stack

- **Web:** React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, i18next
- **API:** Node.js, Express, TypeScript, Mongoose (MongoDB Atlas), Zod, Pino, Sentry, Swagger (OpenAPI)
- **Shared:** a workspace package with Zod schemas, roles and permissions used by both sides
- **Tooling:** npm workspaces, ESLint, Prettier, Vitest, GitHub Actions

## Repository layout

```
apps/
  api/        Express API (src/config holds the settings you can edit)
  web/        React website (src/styles/theme.css holds every colour and design token)
packages/
  shared/     Zod schemas, roles and permissions, brand names
ops/
  keepalive/  Workflow that keeps the free API awake (lives in its own public repo)
docs/         Requirements, deployment guide and the working log
```

## Getting started

You need Node.js 22 or newer (see `.nvmrc`) and a MongoDB database (a free Atlas cluster works).

```bash
npm install
cp apps/api/.env.example apps/api/.env   # fill in MONGODB_URI and the two secrets
cp apps/web/.env.example apps/web/.env.local   # add the Google client ID when you have it
npm run dev                              # API on :8080, website on :5173
```

Useful commands:

| Command               | What it does                                          |
| --------------------- | ----------------------------------------------------- |
| `npm run dev`         | Starts the API and the website together               |
| `npm run build`       | Builds shared, API and web                            |
| `npm test`            | Runs every test suite                                 |
| `npm run typecheck`   | Type-checks every workspace                           |
| `npm run lint`        | Lints the whole repository                            |
| `npm run check:theme` | Fails if a colour is written anywhere but `theme.css` |
| `npm run openapi`     | Writes `apps/api/openapi.json`                        |

API documentation is served at `/docs` when `ENABLE_DOCS=true`.

## Settings you can edit

- **Staff emails and contact numbers:** [`apps/api/src/config/app.config.ts`](apps/api/src/config/app.config.ts).
  List Google account emails under `SUPER_ADMIN`, `TRUST_ADMIN` and `RECEPTIONIST`, and add the
  business WhatsApp number when you have it.
- **Colours, fonts, spacing:** [`apps/web/src/styles/theme.css`](apps/web/src/styles/theme.css).
- **Phone verification delivery:** `verification.phoneCodeDelivery` in the same file. Only `email` works today; `sms` and `whatsapp` are reserved for when a provider is connected.
- **Secrets:** environment variables only. See [`apps/api/.env.example`](apps/api/.env.example).

## Deployment

See [`docs/deployment.md`](docs/deployment.md) for the free-tier setup (Netlify, Render, MongoDB
Atlas, keep-alive pinger).

## Commit style

Commits follow the Conventional Commits format: `feat(web): …`, `fix(api): …`, `docs: …`,
`ci: …`, `chore: …`, `refactor(shared): …`.
