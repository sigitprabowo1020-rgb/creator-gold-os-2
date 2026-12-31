# ADMIN CONTROL — least-privilege foundation

## Current baseline
The existing application has a single `users.role` value (`member` or `admin`) and a broad `requireAdmin` middleware. The new migration adds a permission catalogue, role-to-permission map, and auditable user-role grant records. It does not change existing login behavior or grant any person a new role.

## Roles
- `owner`: full operational scope; sensitive financial actions still require a separate approval workflow.
- `security_admin`: security audit access, approval decisions, and role-change requests.
- `support_admin`: member lookup, suspension requests, and subscription status lookup.
- `finance_admin`: wallet and subscription visibility, adjustment requests, and withdrawal review.
- `content_moderator`: media review and moderation.

## Mandatory enforcement before production use
1. Do not trust role or permission values supplied by the browser.
2. Resolve active grants and permissions on the server for every protected request.
3. Require verified owner-controlled bootstrap before assigning the first owner; never allow public signup to choose a privileged role.
4. Route grants, revocations, wallet adjustments, refunds, and withdrawals through the security approval workflow. The requester cannot approve their own request.
5. Write every grant/revocation and sensitive action to the append-only security audit log in the same database transaction as the action.
6. Use database transactions and row locks for approval decisions; reject stale, expired, duplicate, or already-decided requests.
7. Keep emergency break-glass access documented, time-limited, alerted, and reviewed.

## Migration
Apply `db/migrations/003_admin_control.sql` only after reviewing it against the target PostgreSQL instance and taking a backup. It is additive and intentionally assigns no user roles. Do not assume it is active until a database operator confirms successful application.

## Limitations
This PR supplies schema and documentation only. It does not add API routes, replace `requireAdmin`, bootstrap an owner, or alter the live Floot application. Permission enforcement and integration tests are still required before production use.
