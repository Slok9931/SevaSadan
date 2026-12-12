# Step 6: Hardening and handover

**Goal:** close the gaps that matter before real use, and leave everything documented.

## What was added

- **Activity log.** Every staff change (premises, rooms, check-in, check-out, cancel, no-show, walk-in,
  donation downloads) records who did it and when. Trust admins read it at `/admin/audit`. Writing an
  entry never makes the real action fail, and entries are deleted after two years.
- **Desk summary.** At the top of `/desk`: people arriving today, people in house, free space, and a
  bar for each of the next seven nights.
- **Form errors in Hindi.** Validation messages follow the page language. Tests fail if a message in the
  shared rules has no translation.
- **Security headers** for the website in `netlify.toml`.
- **Optional maintenance trigger** from the keep-alive workflow.
- **Documentation:** README, deployment guide (including Razorpay and a first-run checklist),
  requirements and a working log for every step.

## Security checks made

- Every staff route checks a permission on the server; the screens only hide what you cannot use.
- Sessions: short access tokens, one-use refresh tokens with replay detection, `httpOnly` cookie, and a
  request header required on cookie endpoints.
- One-time codes and Aadhaar hashes use keyed hashes; passwords are not used anywhere.
- The pass and receipt links use long random codes and are rate limited.
- Payment amounts come from the server, signatures are checked in constant time, the webhook is checked
  against the exact bytes received, and amounts must match.
- All input is validated with the shared Zod rules. Search text is escaped. Spreadsheet cells that could
  run formulas are neutralised.
- Logs redact tokens, phone numbers, emails and Aadhaar fields.
- Secrets exist only as environment variables, and the server refuses to start if they are missing or weak.
- Email codes: 5 per hour, 60 seconds apart, 5 wrong tries.

## Known limits

- **Not tried against a live database, Google, Razorpay or an email provider.** The logic is tested
  with in-memory stand-ins and the built server was started and called, but a first run with your accounts
  is needed. Follow the checklist in `docs/deployment.md`.
- **Not seen in a browser.** The screens were built and type-checked but never rendered here.
- **Messages from the server** (for example "not enough space") are in English. Form errors and all
  page text are bilingual.
- **Phone numbers are not verified.** Codes go to email. Phone codes need a paid SMS or WhatsApp provider;
  the setting for it is already in `app.config.ts`.
- **Aadhaar is format-checked only** and is not verified with any authority.
- **No camera scanning** at the desk: a USB or phone scanner that types the code works, as does typing
  the reference.
- **No Content-Security-Policy** yet. Add one after trying the site in a browser.
- **Free hosting** can still restart or sleep. The design tolerates it, but it is not a guarantee.
- **Donation receipts**: ask your accountant what the trust's receipts must show.

## Suggested next steps

1. Run through the first-run checklist with test accounts.
2. Try the site on a phone, in both languages, and tell us what looks wrong.
3. Add a Content-Security-Policy and, if wanted, camera scanning and phone-code verification.
