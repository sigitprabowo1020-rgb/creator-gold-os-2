# CORE SYSTEM and MEMBER CENTER

## Current backend routes

| Capability | Route | Current protection |
|---|---|---|
| Health | GET /api/health | Public; checks PostgreSQL connectivity |
| Register | POST /api/auth/register | Rate-limited; email verification required |
| Verify email | POST /api/auth/verify-email | Rate-limited; one-time token |
| Resend verification | POST /api/auth/resend-verification | Rate-limited; generic response |
| Forgot password | POST /api/auth/forgot-password | Rate-limited; generic response |
| Reset password | POST /api/auth/reset-password | Rate-limited; one-time token |
| Login | POST /api/auth/login | Rate-limited; verified email required |
| Logout | POST /api/auth/logout | Revokes current session cookie |
| Current member | GET /api/auth/me | Authenticated session |
| Admin overview | GET /api/admin/overview | Authenticated admin role |

## Core security rules

- Public registration must always create the `member` role. Never accept a role from browser input.
- Admin access must be granted through a controlled owner-operated process, never through public signup.
- Passwords are hashed with bcrypt; session and auth tokens are random and only their SHA-256 hashes are stored.
- Session cookies are HttpOnly and use SameSite strict. Production must use HTTPS and `COOKIE_SECURE=true`.
- Email verification and password reset tokens expire and are single-use.
- API responses are marked no-store.
- Provider credentials belong only in server-side environment secrets, never in browser code or committed files.

## Required production configuration

Before calling Member Center operational, configure and test all of the following in the hosting provider:

1. PostgreSQL `DATABASE_URL` with TLS enabled.
2. Public HTTPS `APP_ORIGIN` matching the deployed app origin.
3. SMTP credentials and a verified sender domain.
4. `NODE_ENV=production`, `COOKIE_SECURE=true`, and `DATABASE_SSL=true`.
5. Database migrations applied and a tested backup/restore process.
6. Owner email verified, then admin role granted manually using a controlled database operation.
7. Registration, verification, login, logout, password reset, member route denial, and admin route denial/allow tests completed against the deployed environment.

## Known gaps before production

- Automated integration tests against a disposable PostgreSQL database are not yet present.
- CSRF protection should be upgraded to a token-based strategy before enabling sensitive browser write flows.
- Session cleanup/retention and account deletion workflows are not yet implemented.
- Audit events, alerting, abuse monitoring, and a documented admin bootstrap process remain required.
- This repository is not automatically synchronized with the separate Floot-hosted frontend. Deployment and frontend integration must be configured and verified independently.

## CI check

The backend check workflow runs Node.js 20 and executes `npm run check` to catch JavaScript syntax errors. This is a syntax check only; it does not prove database, email, authentication, payment, or hosting integrations work.
