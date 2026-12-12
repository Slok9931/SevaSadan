# Requirements

Decisions confirmed for this project.

| #   | Topic              | Decision                                                                                                  |
| --- | ------------------ | --------------------------------------------------------------------------------------------------------- |
| 1   | Organisation       | One trust and one website. The number of premises can vary.                                               |
| 2   | Premises           | Created and edited from the website by an admin, not fixed in code.                                       |
| 3   | Booking mode       | Every date is instant confirmation. No approval step and no lottery.                                      |
| 4   | Rules              | No strict rules. Sensible limits only where needed to prevent misuse.                                     |
| 5   | Reservations       | No reserved or quota-based allocation.                                                                    |
| 6   | Identity           | Pre-booking needs a phone number and, if possible, Aadhaar verification. Reception does not need Aadhaar. |
| 7   | Donations          | Online donations through Razorpay, with receipts.                                                         |
| 8   | Languages          | English and Hindi only.                                                                                   |
| 9   | WhatsApp           | No business number yet. A config entry holds it for later.                                                |
| 10  | Domain             | None for now. The site runs on free host addresses.                                                       |
| 11  | Other pre-bookings | None. Stay only.                                                                                          |
| 12  | Volume             | About 2,000 people in total. Data older than 2 years is deleted to keep the free database small.          |
| 13  | Staff access       | Google sign-in. Emails are listed per role as arrays in the config file.                                  |
| 14  | Legal records      | Not required.                                                                                             |
| 15  | Other              | Decided by the development team.                                                                          |

## Brand

- Name: **सेवासदन** (SevaSadan). Subtitle: **बिहारी जी मित्र मंडल** (Bihari Ji Mitra Mandal).
- Theme: maroon and white. Every colour lives in one file as a variable.
- Logo: supplied artwork, used in the header, home page and app icons.

## Notes on identity verification

- Pilgrims sign in with a one-time code sent to their **email**. The account is identified by that verified email; the phone number is collected as contact information and is **not verified**. (Identifying accounts by an unverified phone number would let anyone claim someone else's number.) A phone-number code needs a paid SMS or WhatsApp provider, which can be switched on later through `verification.phoneCodeDelivery`.
- Previous note: a phone number is verified with a one-time code. Sending SMS or WhatsApp codes is not free, so
  the provider is chosen in the phone verification step. Email codes are a free fallback.
- Aadhaar numbers can be checked for **format** (12 digits with a valid checksum) at no cost.
  Confirming that a number really belongs to the person needs a government-approved verification
  service and is not included in the free build. When Aadhaar is collected, only the last four
  digits and a one-way hash are stored.

## How each requirement is met

| #   | Requirement                          | Where                                                                                           |
| --- | ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| 1-2 | One trust, any number of premises    | Premises are created in `/admin/premises`; nothing is fixed in code                             |
| 3-5 | Instant, no approval, no lottery     | `POST /bookings` confirms at once when space exists; capacity is counted per night              |
| 4   | No strict rules                      | Only light limits in `app.config.ts` (`booking`), all editable                                  |
| 6   | Phone and Aadhaar for pre-booking    | Phone is collected and kept unverified; Aadhaar is optional, format-checked, last 4 digits kept |
| 7   | Donations with Razorpay and receipts | `/donate`, gapless receipt numbers, printable receipt, admin list and spreadsheet               |
| 8   | English and Hindi                    | Every page and form error; switcher in the header                                               |
| 9   | WhatsApp number later                | `contact.whatsappBusinessNumber` in `app.config.ts`                                             |
| 12  | Delete data after 2 years            | Maintenance job removes stays, nights and audit entries (donations kept unless you turn it on)  |
| 13  | Staff emails by role, Google sign-in | `staffEmails` arrays in `app.config.ts`; Google sign-in at `/staff`                             |
