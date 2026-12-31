# SECURITY CENTER — database foundation

## Added database controls

Migration `db/migrations/002_security_center.sql` adds:

- `security_audit_events`: actor, event, target, request ID, IP, user agent, metadata, and timestamp.
- Database trigger rejects UPDATE and DELETE against audit events, making normal application-role use append-only.
- `security_approval_requests`: records sensitive action, target, amount/currency, reason, requester, approver, status, expiry, and execution timestamps.
- Database constraint prevents the requester from approving their own request.
- Approval status and timestamp consistency checks.

## Required application rules (not yet implemented)

Before using these tables in production, implement server-side routes and tests that:

1. Require an authenticated administrator for requesting/deciding privileged actions.
2. Verify requester and approver are both active admins, and are different accounts.
3. Lock an approval row in a database transaction before decision/execution.
4. Reject expired, already-decided, or already-executed requests.
5. Never execute an action merely because an approval row was created; execution must be a separate authorized operation.
6. Write audit events for request, approval, rejection, expiry, execution, and failed authorization.
7. Never put passwords, session tokens, payment secrets, or full sensitive payment payloads in audit metadata.
8. Restrict direct database access and backups; append-only triggers do not protect against a database owner/superuser who can disable triggers or alter backups.

## Operational safeguards

- Use two separate named administrator accounts; no shared admin logins.
- Keep database credentials least-privileged; application role should not own tables or have trigger-management rights.
- Require MFA at the hosting, GitHub, database, and payment-provider account layers where available.
- Alert on repeated login failures, role changes, unusual wallet activity, and repeated approval attempts.
- Reconcile financial ledger entries against provider settlements regularly.
- Preserve off-site encrypted backups and test restore procedures.
- Require legal/payment-provider review before wallet balances are transferable, withdrawable, or represented as stored value.

## Scope and limitations

This is a schema/documentation foundation only. It does not add API routes, does not activate withdrawals or wallet adjustments, and does not change the live Floot app. PostgreSQL migration, runtime enforcement, monitoring, and independent security testing remain outstanding.
