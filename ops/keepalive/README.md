# Keep-alive pinger

Free hosting puts the API to sleep after about 15 minutes without traffic. This workflow
requests `/health` every 5 minutes so it stays awake.

It must live in its **own public repository** (for example `sevasadan-keepalive`), not inside
this one. Public repositories get unlimited Actions minutes; a 5-minute schedule would use up
the free minutes of a private repository.

## Setup

1. Create a new **public** repository and copy the `.github` folder from this directory into it.
2. In that repository open **Settings, Secrets and variables, Actions, Variables** and add a
   repository variable named `API_URL` with your API address, for example
   `https://sevasadan-api.onrender.com`. It is a variable, not a secret: the address is public.
3. Open the **Actions** tab, choose `keep-alive` and press **Run workflow** once to confirm it works.

## Limits to know about

- GitHub's scheduler is best-effort. Runs can be delayed.
- GitHub disables scheduled workflows in a public repository after about 60 days without any
  repository activity. Commit something now and then, or use a second pinger.
- Add a free monitor such as UptimeRobot or cron-job.org (5-minute interval) pointing at the same
  `/health` address as a second, independent pinger. It also emails you when the API is down.
