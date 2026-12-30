# CREATOR GOLD OS 2.0 — backend foundation

Owner / Founder / Developer attribution: **Sigit Prabowo** (as provided by project owner).

## What is implemented in code
- Express server with Helmet, CORS, rate limits and JSON size limit.
- PostgreSQL schema for users, projects, ideas, payments and append-only wallet ledger.
- Password hashing with bcrypt; signed HttpOnly session cookie.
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
4. Copy `.env.example` to `.env`; set `DATABASE_URL`, `JWT_SECRET` (random 32+ chars), `APP_ORIGIN=http://localhost:3000`, `COOKIE_SECURE=false`.
5. Set `NODE_ENV=development` and run `npm start`.
6. Open `http://localhost:3000`.

## Production setup
- Set `NODE_ENV=production`, `APP_ORIGIN=https://your-domain`, `COOKIE_SECURE=true`, `DATABASE_SSL=true`.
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
- Add CSRF protection/origin validation for any cross-site deployment changes, email verification, password reset, account deletion, audit logging, admin roles, abuse monitoring, stronger schema validation, and automated tests before a public launch.
- Never put private keys in browser code.
