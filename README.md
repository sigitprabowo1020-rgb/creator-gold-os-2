# CREATOR GOLD OS 2.0 — backend foundation

Owner / Founder / Developer attribution: **Sigit Prabowo** (as provided by project owner).

## What is implemented in code
- Express server with Helmet, CORS, rate limits and JSON size limit.
- PostgreSQL schema for users, projects, ideas, payments and append-only wallet ledger.
- Password hashing with bcrypt; cryptographically random HttpOnly session cookie whose SHA-256 verifier is stored server-side for revocation.
- Server-side session expiry and logout revocation; member/admin role field and admin-only overview endpoint.
- Email verification required before login, resend verification, and one-time password reset links; only token hashes are stored.
- SMTP delivery configured for Resend using server-only environment variables.
- API responses marked no-store and same-origin request-origin check for browser write requests.
- Authenticated project and idea endpoints.
- GOLD AI server endpoint using OpenAI Responses API; key stays server-side.
- Xendit invoice creation and callback-token verification.
- Wallet credits posted in a DB transaction only after verified PAID callback and exact amount match; unique payment_id prevents duplicate credit.
- Basic web client for registration/login, projects, ideas, AI and wallet invoice/history.
- Health endpoint reports DB connectivity.

## Required to run
- Node.js 20+
- PostgreSQL database with TLS in production
- Public HTTPS hosting/server
- Environment variables from `.env.example`
- For email: a Resend account, a verified sending domain, and a Resend API key.
- For AI: an active AI provider API key and billing/access.
- For payments: a verified Xendit merchant account, secret key, callback token, and publicly reachable HTTPS callback URL.

## Run locally
1. `npm install`
2. Create PostgreSQL database.
3. Apply `db/schema.sql` using your PostgreSQL admin console.
4. Copy `.env.example` to `.env`; set `DATABASE_URL`, `APP_ORIGIN=http://localhost:3000`, `COOKIE_SECURE=false`, and valid Resend SMTP settings.
5. Run `npm start`.
6. Open `http://localhost:3000`.

## Resend email setup
1. Add a sending domain in the Resend dashboard and complete its DNS verification. The sender address must belong to a verified domain. Resend may provide a test sender for initial testing; use it only within Resend's current restrictions.
2. Create a Resend API key with sending permission.
3. In your hosting provider's server-side environment/secrets settings, set:
   - `SMTP_HOST=smtp.resend.com`
   - `SMTP_PORT=465`
   - `SMTP_SECURE=true`
   - `SMTP_USER=resend`
   - `SMTP_PASS=<your Resend API key>`
   - `SMTP_FROM=CREATOR GOLD OS <auth@your-verified-domain.example>`
4. Set `APP_ORIGIN` to the public HTTPS address of this application.
5. Redeploy/restart the server, then test registration, verification, resend, and password reset. Never put the API key in browser code, chat, or GitHub.

## Production setup
- Set `NODE_ENV=production`, `APP_ORIGIN=https://your-domain`, `COOKIE_SECURE=true`, `DATABASE_SSL=true`.
- Configure Resend SMTP using the server-only variables above. Never expose them in browser code.
- Use a secret manager for credentials. Never commit `.env`.
- Set Xendit callback URL to `https://your-domain/api/wallet/xendit-callback`.
- Configure AI and Xendit credentials only on the server.
- Add a real domain, TLS, database backups, monitoring, alerting, log retention, dependency scanning and security review before public launch.
- Configure Xendit callback retries and test payment states in provider test mode before accepting real money.

## Important boundaries / not yet production-certified
This package is an implementation foundation, not a deployed service. It has not been run against your live PostgreSQL, Resend account, AI account, or Xendit merchant account in this chat. Credentials, database, domain, hosting and provider-side callback configuration are not available here. Therefore the four statuses cannot honestly be marked green yet.
- AI responses incur provider charges and must be budgeted/rate-limited.
- Payment invoice route is a basic top-up flow, not a licensed stored-value/e-money service. Do not represent it as a bank account or withdrawable wallet. Legal, tax, consumer-protection and payment-provider review is required before production.
- Xendit callback-token verification must be matched to the actual configured webhook method/account; test with provider test mode.
- Account deletion, admin bootstrap, audit logging, abuse monitoring, stronger schema validation, CSRF tokens, and automated tests remain required before public launch.
- After applying the updated schema and verifying the owner email, promote the owner account to admin manually with: `UPDATE users SET role='admin' WHERE email='YOUR_VERIFIED_OWNER_EMAIL';`. Never make a public registration form capable of selecting the admin role.
- Never put private keys in browser code.


## Web push notifications
The repository includes browser subscription endpoints and a service worker for Web Push.
1. Apply the additional `push_subscriptions` table from `db/schema.sql`.
2. Install dependencies with `npm install` (includes `web-push`).
3. Generate one VAPID key pair using `npx web-push generate-vapid-keys`. Store the public key as `VAPID_PUBLIC_KEY` and the private key as `VAPID_PRIVATE_KEY` in the server's secret settings. Set `VAPID_SUBJECT` to a monitored `mailto:` address or HTTPS contact URL. Never commit the private key.
4. Deploy the updated server over HTTPS. Sign in, then press **Aktifkan Notifikasi** and allow the browser permission.
5. An authenticated admin can send a broadcast using `POST /api/push/broadcast` with JSON `{"title":"...","body":"...","url":"/"}`. This endpoint is admin-only.
6. iPhone/iPad: use Safari on iOS/iPadOS 16.4 or later, add the site to the Home Screen, launch it from the Home Screen icon, then allow notifications.
The browser permission and subscription do not prove delivery; verify delivery on a real device after server secrets and deployment are configured. This repository change does not itself deploy the server or configure secrets.
