# Step 5: Donations with Razorpay and receipts

**Goal:** accept voluntary online donations, give every donor a numbered receipt, and let the trust
see and export what was received.

## What was built

- **Donate without an account.** A donor gives a name, email, amount and optionally a phone and a
  message. If a pilgrim is signed in, the donation is also listed under their name.
- **Payment flow.** The server creates a Razorpay order for the amount in paise. The browser opens
  Razorpay's payment window. When it reports success, the browser sends the payment details back and
  the server checks Razorpay's signature using the secret key. Amounts always come from the server.
- **The webhook is the safety net.** Razorpay also tells the server about a successful payment
  directly (`POST /api/v1/webhooks/razorpay`), so a donation is still recorded if the donor closes the
  browser. The webhook's signature is checked against the exact bytes received, and the amount must
  match.
- **Gapless receipt numbers.** The browser and the webhook usually report the same payment at the
  same moment. Only the request that wins the change to "paid" asks for the next number, so numbers
  never repeat and none are skipped. Numbers look like `SS/2026-27/000001` and restart each financial
  year (April to March). A test pays 6 donations with both reports at once and checks the numbers are
  exactly 1 to 6. If a restart ever leaves a payment without a number, the maintenance job numbers it.
- **Receipt page** with the trust's name and details from `app.config.ts` (registration, PAN, 80G are
  printed only if filled in), printable from the browser. It opens from a secret link in the email.
- **Trust view.** Admin list of paid donations with the total for a date range (Indian calendar days)
  and a spreadsheet download. Cells that a spreadsheet could run as a formula are neutralised.
- **Housekeeping.** Donations started but never paid are removed after a week. Paid donation records
  are kept for the trust's accounts unless `deleteDonationsAfterRetention` is turned on.
- Donations stay closed until the Razorpay keys are added; the page says so.

## You will need

1. A Razorpay account with the trust's business details verified (this can take days).
2. Test keys first: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.
3. A webhook in the Razorpay dashboard pointing at `https://<your-api>/api/v1/webhooks/razorpay`
   (the API's own address, not the website's), listening for `payment.captured` and `order.paid`,
   with a secret you also set as `RAZORPAY_WEBHOOK_SECRET`.
4. Receipt details (registration number, PAN, 80G) in `app.config.ts`, once you have them. Ask your
   accountant what a valid receipt must show for the trust.

Razorpay charges a fee on each payment. The platform itself runs on free tiers.

## How it was checked

Tests cover the order, signature checks, repeat confirmation, the webhook (wrong signature, wrong
amount, unrelated events), receipt numbering under simultaneous reports and across financial years,
the Indian-day date range, spreadsheet safety, and permissions. Not checked: a real Razorpay payment.
Please run a test-mode payment end to end before going live.
