# Step 1: Foundation

**Goal:** a working skeleton that deploys on free tiers, with the look of the site, the settings
file, and the quality checks in place, so every later feature has solid ground.

## What was built

### Repository and tooling (`chore: scaffold npm workspaces monorepo…`)

- One repository with three workspaces: `apps/api`, `apps/web`, `packages/shared`.
- ESLint, Prettier, an EditorConfig and a Node version file keep the code consistent.
- `scripts/check-theme-tokens.mjs` fails the build if a colour value is written anywhere in the web
  source except `theme.css`. This enforces "all colours are variables".

### Brand assets (`feat(web): add logo and app icons…`)

- The supplied logo was cleaned to a transparent background so it sits on white, then exported as
  the page logo, a browser icon and app icons (64, 192 and 512 pixels).

### Shared package (`feat(shared): …`)

- **Roles and permissions:** `SUPER_ADMIN`, `TRUST_ADMIN`, `RECEPTIONIST`, `PILGRIM` and a table of
  what each may do. The API will enforce it and the website mirrors it. Tests prove that a lower
  role never has a permission a higher role lacks.
- **Validation (Zod):** Indian mobile numbers (normalised to `+91…`), email, Aadhaar number
  _format_ with the Verhoeff checksum, pagination, and the response shapes shared by API and web.

### API foundation (`feat(api): …`)

- **Settings you edit:** `apps/api/src/config/app.config.ts` holds the staff emails per role (as
  arrays), the WhatsApp business number (empty for now), the helpline, and the 2-year data
  retention. It is validated at startup, so a typo in an email stops the server with a clear message.
- **Environment variables** are validated with Zod and all problems are reported at once.
- **Logging** with Pino (personal data redacted), **error reporting** with Sentry (off until a DSN
  is set), and one error format for every failure, carrying a request id.
- **Express app:** security headers, CORS allow-list, request size limit, rate limiting.
- **Endpoints:** `GET /health` (fast, used by the pinger), `GET /ready` (checks the database),
  `GET /api/v1/config/public` (brand and contact numbers for the website).
- **Swagger** documentation at `/docs`, generated from the Zod schemas, protected by a password in
  production and switched off unless enabled.
- **Role resolver:** turns a Google email into a role using the config file. Used in the next step.
- **Keep-alive support:** an in-process ping, plus the website's early wake-up call.

### Website (`feat(web): …`)

- **Design tokens:** `src/styles/theme.css` holds every colour, font, radius, shadow and size.
  Maroon and white. Tailwind reads only these variables.
- **Languages:** English and Hindi with a switcher; the choice is remembered. A test fails if a
  translation is missing, empty, or Hindi text is not in Devanagari.
- **Brand:** the header always shows सेवासदन with बिहारी जी मित्र मंडल beneath it, beside the logo.
- **Pages:** home (hero, how a stay works, "your stay is free"), coming-soon pages for Book,
  Donate and Staff sign-in, and a not-found page.
- **Cold-start friendly:** the site wakes the API on load and shows a calm "connecting" status in the
  footer, retrying patiently while a sleeping server wakes.
- Accessible by default: skip link, visible focus, labelled controls, reduced-motion support.

### Delivery (`ci: …`, `chore(ops): …`)

- `ci.yml`: format check, lint, theme check, type check, tests, build and OpenAPI export.
- `deploy-api.yml`: deploys to Render only after CI passes, then smoke-tests `/health`.
- `backup.yml`: weekly encrypted database dump.
- `netlify.toml`: builds the site and forwards `/api/*` to the API.
- `ops/keepalive`: the 5-minute pinger workflow, to be placed in its own public repository.

## How to run it

```bash
npm install
cp apps/api/.env.example apps/api/.env     # set MONGODB_URI
npm run dev
```

Open http://localhost:5173. API docs: http://localhost:8080/docs.

## How it was checked

- 38 automated tests pass (shared 23, API 15 in total with config and endpoint tests, plus 3 web
  translation tests); type check, lint, formatting and the theme check are clean; both apps build.
- The API was started and its health, docs and public-config endpoints were called.
- The website was built, but it was not opened in a browser here, so check the look on your machine.

## Decisions worth knowing

- **Aadhaar:** only the number's format is checked. Real verification needs an approved service and
  is not free. Stored data will be limited to the last four digits and a hash.
- **Phone verification:** sending SMS or WhatsApp codes costs money, so the provider is chosen in
  the phone verification step. Email codes are a free fallback.
- **Dependencies:** the latest releases were installed. TypeScript is pinned to 5.9 because the
  linting tools do not support the newest version yet.

## Next step

Step 2: staff sign-in with Google, roles from the config file, protected API routes and the
premises screens, so the admin can create premises and rooms from the website.
