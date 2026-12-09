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

| Variable           | Value                                                                  |
| ------------------ | ---------------------------------------------------------------------- |
| `NODE_VERSION`     | `22`                                                                   |
| `NODE_ENV`         | `production`                                                           |
| `MONGODB_URI`      | Atlas connection string                                                |
| `CORS_ORIGINS`     | Your website address, for example `https://sevasadan.netlify.app`      |
| `TRUST_PROXY_HOPS` | `2` (Netlify forwards to Render)                                       |
| `PUBLIC_API_URL`   | Your Render address, for the in-process ping                           |
| `ENABLE_DOCS`      | `true` or `false`. If `true`, also set `DOCS_USER` and `DOCS_PASSWORD` |
| `SENTRY_DSN`       | Optional                                                               |

Create a **Deploy Hook** in Render and save its URL as the GitHub repository secret
`RENDER_DEPLOY_HOOK_URL`. Add the repository variable `API_URL` with your Render address.

A free Render service sleeps after about 15 minutes without traffic and takes up to a minute to
wake. One always-on free service uses almost all of the monthly free hours, so run only one.

## 3. Website: Netlify (free)

1. Import the repository. The settings come from `netlify.toml`.
2. Edit `netlify.toml` and replace `REPLACE-WITH-YOUR-API.onrender.com` with your Render address.
   Netlify forwards `/api/*` to the API so the browser sees one address and login cookies work.

## 4. Keep-alive pinger

Follow [`ops/keepalive/README.md`](../ops/keepalive/README.md). Add a second pinger such as
UptimeRobot for resilience.

## 5. Check

- `https://<your-api>/health` returns `{"ok":true,...}`.
- The website footer shows "Server connected".
- `https://<your-api>/docs` shows the API documentation (if enabled).
