# CREATOR GOLD OS 2.0 — Modular Architecture

## Purpose
Evolve the existing application in controlled, reviewable stages. Preserve the current app and existing data. Do not replace the Floot app or treat this repository as automatically synchronized with Floot.

## Integration boundary
- Floot remains the current published application shell.
- This GitHub repository contains a separate Node.js/Express backend foundation and a basic HTML client.
- There is no confirmed automatic two-way synchronization or deployment from this repository to the Floot project.
- Supabase, email, payment, storage, and streaming services must be explicitly configured and tested before they are considered active.

## Target modules

1. **CORE SYSTEM** — configuration, health checks, shared validation, error handling, service boundaries.
2. **MEMBER CENTER** — registration, email verification, login, logout, password reset, profile, member dashboard.
3. **ADMIN CONTROL** — role-based access, admin dashboard, least-privilege operations, owner bootstrap.
4. **MEDIA CENTER** — private photo/video upload, validation, upload progress, access control, moderation and deletion.
5. **LIVE CENTER** — streaming sessions, host controls, audience access, moderation, optional replay/recording. Requires a configured real-time streaming provider; object storage alone is not live streaming.
6. **GOLD WALLET** — append-only ledger, transaction references, idempotency, reconciliation. Do not represent the balance as a bank account or regulated e-money product.
7. **SUBSCRIPTION CENTER** — daily, weekly, monthly and yearly plans; consent-based auto-renewal; cancellation; receipts; failed-payment handling.
8. **MARKETPLACE** — product listings, orders, payment state, refunds and seller workflows.
9. **SECURITY CENTER** — audit events, fraud controls, rate limits, alerts, backups, retention and dual approval for high-risk actions.
10. **NOTIFICATION CENTER** — email and in-app notices for account, media, payment and moderation events.

## Current repository baseline (reviewed)
- Express backend and a single `server.js`.
- Single-page client at `public/index.html`.
- PostgreSQL schema at `db/schema.sql`.
- Existing foundations include password hashing, email verification/reset token flow, revocable server-side sessions, member/admin role checks, projects/ideas, AI endpoint, basic Xendit invoice/callback and a wallet ledger.
- Existing README says the backend has not been tested against live database, SMTP, AI or Xendit credentials and is not production-certified.

## Known gaps before production
- No implemented media upload or LIVE streaming module.
- No subscription plans/renewal lifecycle.
- No complete audit log or dual-approval workflow.
- No completed owner/admin bootstrap workflow.
- No full automated test suite, operational monitoring or recovery verification.
- No confirmed production hosting, live database, verified email sender, payment webhook configuration or streaming provider.
- Existing wallet top-up is a basic payment integration foundation, not a licensed stored-value or payout service.

## Safe delivery sequence
1. Inventory existing endpoints, schema and client behavior; add tests before refactoring.
2. Extract shared configuration, database access, validation and error handling without changing API behavior.
3. Isolate authentication/member and admin modules; verify session and authorization tests.
4. Add append-only audit records and protected administrative workflows.
5. Design wallet and subscription schema with atomic transactions, idempotency and reconciliation tests.
6. Add media storage with private access, upload validation and ownership checks.
7. Integrate a real-time streaming provider for LIVE; test host, viewer, moderation and replay permissions.
8. Add marketplace flows and payment provider test-mode verification.
9. Run security, integration and mobile-browser tests before any production deployment.

## Financial safety rules
- Keep subscription fees separate from marketplace commissions.
- Support daily, weekly, monthly and yearly billing intervals.
- Auto-renewal requires explicit opt-in and clear price/renewal terms.
- Never create a negative wallet balance or silently debit a member.
- Failed or insufficient-balance renewals must remain unpaid and notify the member.
- Cancellation, refunds and receipts must be visible and auditable.
- Do not activate real-money recurring charges until provider, pricing, legal terms and owner approval are confirmed.
- High-risk withdrawals or adjustments require a second authorized approver; an actor must not approve their own action.

## Change management
- Work on feature branches, not directly on `main`.
- Make small, reviewable changes with tests and a clear rollback path.
- Do not commit secrets, credentials, real user data or private media.
- Do not claim a feature is active until it is deployed and verified end-to-end.
