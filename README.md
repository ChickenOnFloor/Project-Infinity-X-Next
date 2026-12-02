# Project Infinity X — Next.js (unified)

Storefront, admin panel, and backend API in **one** Next.js project, deployed
as **one** Vercel project. This replaces the earlier setup of a separate
Vite/React frontend + Express backend as two different deployments.

## Why this is simpler than the old setup

The old setup had two separate Vercel deployments (frontend + backend) on
two different domains, which meant:
- CORS configuration (`ALLOWED_ORIGIN`) had to be kept in sync
- Two separate places for Vercel's Deployment Protection / Attack Challenge
  Mode to potentially block requests
- Two sets of environment variables, two things to redeploy, two URLs to
  keep straight

Here, the storefront (`/`), the admin panel (`/admin`), and every API route
(`/api/stock`, `/api/checkout`, `/api/webhook/kelviq`, `/api/admin/*`) all live on the same
domain. Requests from the storefront to `/api/stock` are same-origin —
there is no CORS involved at all, so there's nothing to misconfigure there.

## Project structure

```
app/
  page.jsx                    ← storefront (hero, games, pricing, FAQ)
  admin/page.jsx               ← admin panel UI
  layout.jsx                   ← root layout, fonts
  globals.css                  ← all styles (storefront + admin)
  api/
    stock/route.js             ← GET  /api/stock            (public)
    checkout/route.js          ← POST /api/checkout          (creates Kelviq sessions)
    webhook/kelviq/route.js    ← POST /api/webhook/kelviq    (Kelviq calls this)
    admin/login/route.js       ← POST/DELETE /api/admin/login (session sign-in/out)
    admin/stock/route.js       ← GET  /api/admin/stock       (session-protected)
    admin/sales/route.js       ← GET  /api/admin/sales       (session-protected)
    admin/keys/import/route.js ← POST /api/admin/keys/import (session-protected)
lib/
  db.js       ← MongoDB connection (cached across requests/hot-reloads)
  email.js    ← Resend email sending
  adminAuth.js← signed admin session and authorization helpers
models/
  Key.js      ← Mongoose schema for stocked keys
scripts/
  import-keys.js ← CLI bulk-import, alternative to the /admin UI
```

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in:

- `MONGODB_URI` — your MongoDB connection string
- `RESEND_API_KEY`, `FROM_EMAIL` — for sending key-delivery emails
- `KELVIQ_SERVER_API_KEY` — Kelviq Server API key
- `KELVIQ_WEBHOOK_SECRET` — signing secret for the Kelviq webhook endpoint
- `KELVIQ_PLAN_MONTH` / `KELVIQ_PLAN_THREE_MONTHS` / `KELVIQ_PLAN_LIFETIME` —
  plan identifiers from your Kelviq catalog. Each key plan is charged once;
  the key itself determines whether access lasts one month, three months, or
  a lifetime.
- `KELVIQ_ENV` — `sandbox` for testing or `production` for live checkout
- `SITE_URL` — public base URL for checkout success and cancel redirects
- `ADMIN_ALERT_EMAIL` — admin recovery inbox and low/out-of-stock alerts
- `ADMIN_USERNAME` and `ADMIN_PASSWORD` — credentials for `/admin`
- `ADMIN_SESSION_SECRET` — long random secret used to sign eight-hour admin
  sessions (generate with `openssl rand -hex 32`)
- `FLOWAUTH_DATA_ENCRYPTION_KEY` — stable secret used to encrypt generated
  FlowAuth keys saved with purchase records (generate with `openssl rand -hex 32`).
  If omitted, `ADMIN_SESSION_SECRET` is used; keep that value stable or existing
  saved keys will no longer decrypt.

Password recovery also needs `FROM_EMAIL`, `RESEND_API_KEY`, and `APP_URL`
(or `SITE_URL`) set in the server environment. Set `ADMIN_ALERT_EMAIL` to an
inbox you control. Recovery links expire after 30 minutes, work once, and
resetting the password signs out existing admin sessions.

Add all three admin values to `.env.local` for local development and to the
Vercel project's Environment Variables for deployment. Admin API requests use
an `HttpOnly`, `Secure` in production, `SameSite=Strict` session cookie; the
password is never saved in browser storage. Changing `ADMIN_SESSION_SECRET`
invalidates existing sessions. The admin dashboard shows verified purchases,
revenue, generated keys, and email-delivery status. Generated keys are
encrypted in MongoDB and returned only from the signed-in admin sales endpoint.
Legacy imported inventory is collapsed and is not used for new orders.

There's no `ALLOWED_ORIGIN` anymore — nothing to configure there.

### 3. Run locally

```bash
npm run dev
```

- Storefront: `http://localhost:3000`
- Admin panel: `http://localhost:3000/admin`
- Stock API: `http://localhost:3000/api/stock`

### 4. Import your key stock

Either use the `/admin` page (paste keys into the textarea), or the CLI:

```bash
node scripts/import-keys.js month ./keys/month.txt
node scripts/import-keys.js three-month ./keys/three-month.txt
node scripts/import-keys.js lifetime ./keys/lifetime.txt
```

The storefront, admin panel, imports, and delivery emails call the plans
**Month**, **3 Months**, and **Lifetime**. Existing MongoDB keys remain
compatible: their stored `weekly` and `monthly` values are treated as the
Month and 3 Months stock buckets, respectively.

## Deploying to Vercel

1. Push this repo to GitHub, import it in Vercel (Next.js is auto-detected
   — no `vercel.json` needed at all).
2. Add every variable from `.env.example` in Settings → Environment
   Variables.
3. Deploy.
4. In Kelviq, configure a webhook for `checkout.completed` and set the URL to:
   ```
   https://your-project.vercel.app/api/webhook/kelviq
   ```
   Store its signing secret in `KELVIQ_WEBHOOK_SECRET`.
5. Check your Vercel project's **Settings → Deployment Protection** and
   **Settings → Firewall**. If either "Vercel Authentication", "Password
   Protection", or "Attack Challenge Mode" is on, it'll block requests
   before your code even runs — turn these off for a public storefront.

**MongoDB Atlas:** under Network Access, allow `0.0.0.0/0` — Vercel's
serverless functions don't have a fixed IP.

## Admin panel access

Sign in at `/admin` with the `ADMIN_USERNAME` and `ADMIN_PASSWORD` configured
in the server environment. Successful sign-in creates an eight-hour,
HttpOnly, signed session cookie. Admin APIs check that session on every
request. Use **Forgot password?** on the sign-in page to email a one-time reset
link to `ADMIN_ALERT_EMAIL`. Configure the recovery mail settings above in
both `.env.local` and Vercel. The dashboard's MongoDB inventory is legacy
imported stock; it does not include sales or keys generated directly through
FlowAuth.

## What happens on a sale

1. The storefront asks `/api/checkout` to create a Kelviq hosted checkout session.
2. After payment, Kelviq signs and sends a `checkout.completed` event to
   `/api/webhook/kelviq`.
3. The route matches the plan and asks FlowAuth to generate a key with the
   matching access duration.
4. Resend delivers the key and a receipt containing the paid amount,
   currency, purchase date, checkout ID, and buyer email.
5. If key generation or email delivery fails, the webhook returns an error
   so Kelviq can retry. The checkout ID is used as the FlowAuth idempotency
   key to avoid generating a different key on a retry.

## Notes

- **Idempotent key creation:** Kelviq signatures and timestamps are verified,
  and FlowAuth receives the checkout ID as its idempotency key.
- **DNS workaround included:** `lib/db.js` forces Google/Cloudflare DNS
  servers for the MongoDB connection, which fixes `querySrv ECONNREFUSED`
  errors some local networks/ISPs cause. Harmless on Vercel.
