# CREATOR GOLD OS 2.0 — backend foundation

Owner / Founder / Developer attribution: **Sigit Prabowo** (as provided by project owner).

## What is implemented in code
- Express server with Helmet, CORS, rate limits and JSON size limit.
- PostgreSQL schema for users, projects, ideas, payments and append-only wallet ledger.
- Password hashing with bcrypt; cryptographically random HttpOnly session cookie whose SHA-256 verifier is stored server-side for revocation.
- Server-side session expiry and logout revocation; member/admin role field and admin-only overview endpoint.
- Email verification required before login, resend verification, and one-time password reset links; only token hashes are stored.
- SMTP delivery configured using server-only environment variables.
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
- For AI: an active AI provider API key and billing/access.
- For payments: a verified Xendit merchant account, secret key, callback token, and publicly reachable HTTPS callback URL.

## Run locally
1. `npm install`
2. Create PostgreSQL database.
3. Apply `db/schema.sql` using your PostgreSQL admin console.
4. Copy `.env.example` to `.env`; set `DATABASE_URL`, `APP_ORIGIN=http://localhost:3000`, `COOKIE_SECURE=false`, and valid SMTP settings.
5. Set `NODE_ENV=development` and run `npm start`.
6. Open `http://localhost:3000`.

## Production setup
- Set `NODE_ENV=production`, `APP_ORIGIN=https://your-domain`, `COOKIE_SECURE=true`, `DATABASE_SSL=true`.
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` using your email provider. Never expose these in browser code.
- Use a secret manager for credentials. Never commit `.env`.
- Set Xendit callback URL to `https://your-domain/api/wallet/xendit-callback`.
- Configure AI and Xendit credentials only on the server.
- Add a real domain, TLS, database backups, monitoring, alerting, log retention, dependency scanning and security review before public launch.
- Configure Xendit callback retries and test payment states in provider test mode before accepting real money.

## Important boundaries / not yet production-certified
This package is an implementation foundation, not a deployed service. It has not been run against your live PostgreSQL, AI account, or Xendit merchant account in this chat. Credentials, database, domain, hosting and provider-side callback configuration are not available here. Therefore the four statuses cannot honestly be marked green yet.
- AI responses incur provider charges and must be budgeted/rate-limited.
- Payment invoice route is a basic top-up flow, not a licensed stored-value/e-money service. Do not represent it as a bank account or withdrawable wallet. Legal, tax, consumer-protection and payment-provider review is required before production.
- Xendit callback-token verification must be matched to the actual configured webhook method/account; test with provider test mode.
- Account deletion, admin bootstrap, audit logging, abuse monitoring, stronger schema validation, CSRF tokens, and automated tests remain required before public launch.
- After applying the updated schema and verifying the owner email, promote the owner account to admin manually with: `UPDATE users SET role='admin' WHERE email='YOUR_VERIFIED_OWNER_EMAIL';`. Never make a public registration form capable of selecting the admin role.
- Never put private keys in browser code.
