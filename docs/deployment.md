# Deployment on free tiers

Order matters: database first, then API, then website, then the pinger.

## 1. Database: MongoDB Atlas (free cluster)

1. Create a free cluster and a database user with read and write access to one database.
2. Under Network Access allow connections from anywhere (`0.0.0.0/0`). Render's free tier has no
   fixed address, so the database password must be long and random.
3. Copy the connection string. It becomes `MONGODB_URI`.

The free cluster has no automatic backups. The `backup` workflow in `.github/workflows` takes a
weekly encrypted dump. Add the repository secrets `MONGODB_URI` and `BACKUP_PASSPHRASE`, and try a
restore once before real data arrives.

## 2. API: Render (free web service)

| Setting       | Value                                                                             |
| ------------- | --------------------------------------------------------------------------------- |
| Build command | `npm ci && npm run build -w @sevasadan/shared && npm run build -w @sevasadan/api` |
| Start command | `npm run start -w @sevasadan/api`                                                 |
| Auto-deploy   | **Off.** The `deploy-api` workflow triggers deploys after CI passes.              |

Environment variables:

| Variable             | Value                                                                  |
| -------------------- | ---------------------------------------------------------------------- |
| `NODE_VERSION`       | `22`                                                                   |
| `NODE_ENV`           | `production`                                                           |
| `MONGODB_URI`        | Atlas connection string                                                |
| `JWT_ACCESS_SECRET`  | A random string of 32 or more characters (see `.env.example`)          |
| `OTP_SECRET`         | A different random string of 32 or more characters                     |
| `GOOGLE_CLIENT_ID`   | Google OAuth client ID for staff sign-in                               |
| `EMAIL_PROVIDER`     | `brevo` or `resend`, with `BREVO_API_KEY` or `RESEND_API_KEY`          |
| `EMAIL_FROM_ADDRESS` | A sender address your email provider has verified                      |
| `CORS_ORIGINS`       | Your website address, for example `https://sevasadan.netlify.app`      |
| `TRUST_PROXY_HOPS`   | `2` (Netlify forwards to Render)                                       |
| `PUBLIC_API_URL`     | Your Render address, for the in-process ping                           |
| `ENABLE_DOCS`        | `true` or `false`. If `true`, also set `DOCS_USER` and `DOCS_PASSWORD` |
| `SENTRY_DSN`         | Optional                                                               |

Create a **Deploy Hook** in Render and save its URL as the GitHub repository secret
`RENDER_DEPLOY_HOOK_URL`. Add the repository variable `API_URL` with your Render address.

A free Render service sleeps after about 15 minutes without traffic and takes up to a minute to
wake. One always-on free service uses almost all of the monthly free hours, so run only one.

## 3. Website: Netlify (free)

1. Import the repository. The settings come from `netlify.toml`.
2. Edit `netlify.toml` and replace `REPLACE-WITH-YOUR-API.onrender.com` with your Render address.
   Netlify forwards `/api/*` to the API so the browser sees one address and login cookies work.

Set the Netlify environment variable `VITE_GOOGLE_CLIENT_ID` to the same Google client ID.

## 3b. Google sign-in for staff

1. In Google Cloud Console create an OAuth client of type **Web application**.
2. Add your website address (for example `https://sevasadan.netlify.app`) and
   `http://localhost:5173` as **Authorised JavaScript origins**. No redirect URI is needed.
3. Put the client ID in `GOOGLE_CLIENT_ID` (API) and `VITE_GOOGLE_CLIENT_ID` (website).
4. Add staff Google emails to `apps/api/src/config/app.config.ts` and redeploy.

## 3c. Email for sign-in codes

Create a free Brevo or Resend account, verify a sender address, and set `EMAIL_PROVIDER` and the
matching API key. `console` only prints codes and is refused in production.

## 3d. Donations with Razorpay

1. Finish Razorpay's business verification for the trust. Use **test keys** first.
2. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the API. The donate page opens when both exist.
3. In the Razorpay dashboard add a **webhook** to `https://<your-api>/api/v1/webhooks/razorpay`
   (the API address itself, **not** the website), for the events `payment.captured` and `order.paid`.
   Choose a secret and set the same value as `RAZORPAY_WEBHOOK_SECRET`.
4. Make a small test-mode donation and check that the receipt email and receipt page appear and that
   the donation shows under **Admin, Donations**.
5. Fill in the trust's details under `donation.organisation` in `app.config.ts` and confirm with your
   accountant what a valid receipt must show. Switch to live keys only after this.

## 3e. First run checklist

1. Sign in at `/staff` with a listed Google account.
2. Under **Admin, Premises** add each place with its English and Hindi name and address.
3. Add its rooms, dormitories and halls. The booking capacity is the total number of people they sleep.
4. Sign in as a pilgrim at `/login` (the code arrives by email), make a booking, and open the pass.
5. At `/desk` find the booking, check it in, and check it out.

## 4. Keep-alive pinger

Follow [`ops/keepalive/README.md`](../ops/keepalive/README.md). Add a second pinger such as
UptimeRobot for resilience.

## 5. Check

- `https://<your-api>/health` returns `{"ok":true,...}`.
- The website footer shows "Server connected".
- `https://<your-api>/docs` shows the API documentation (if enabled).
