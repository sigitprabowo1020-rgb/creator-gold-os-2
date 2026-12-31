-- Security Center foundation: append-only audit trail and dual-control approvals.
-- Apply after db/schema.sql. This migration creates controls only; it does not
-- enable withdrawals, subscriptions, wallet debits, or real-money transfers.

CREATE TABLE IF NOT EXISTS security_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (length(event_type) BETWEEN 1 AND 100),
  target_type TEXT NOT NULL CHECK (length(target_type) BETWEEN 1 AND 80),
  target_id TEXT,
  request_id TEXT,
  ip_address INET,
  user_agent TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS security_audit_created_idx
  ON security_audit_events(created_at DESC);
CREATE INDEX IF NOT EXISTS security_audit_actor_created_idx
  ON security_audit_events(actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS security_audit_target_idx
  ON security_audit_events(target_type, target_id);

-- Audit rows are append-only for the application DB role.
CREATE OR REPLACE FUNCTION prevent_security_audit_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'security_audit_events is append-only';
END;
$$;

DROP TRIGGER IF EXISTS security_audit_no_update ON security_audit_events;
CREATE TRIGGER security_audit_no_update
  BEFORE UPDATE OR DELETE ON security_audit_events
  FOR EACH ROW EXECUTE FUNCTION prevent_security_audit_mutation();

CREATE TABLE IF NOT EXISTS security_approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type TEXT NOT NULL CHECK (action_type IN (
    'WALLET_ADJUSTMENT',
    'WITHDRAWAL',
    'ADMIN_ROLE_CHANGE',
    'REFUND',
    'HIGH_VALUE_PURCHASE'
  )),
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  amount BIGINT CHECK (amount IS NULL OR amount > 0),
  currency TEXT NOT NULL DEFAULT 'IDR',
  reason TEXT NOT NULL CHECK (length(trim(reason)) BETWEEN 5 AND 1000),
  request_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  approved_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING','APPROVED','REJECTED','EXPIRED','EXECUTED')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
  decided_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (approved_by IS NULL OR approved_by <> requested_by),
  CHECK (
    (status = 'PENDING' AND approved_by IS NULL AND decided_at IS NULL AND executed_at IS NULL)
    OR (status = 'APPROVED' AND approved_by IS NOT NULL AND decided_at IS NOT NULL AND executed_at IS NULL)
    OR (status = 'REJECTED' AND approved_by IS NOT NULL AND decided_at IS NOT NULL AND executed_at IS NULL)
    OR (status = 'EXPIRED' AND decided_at IS NOT NULL AND executed_at IS NULL)
    OR (status = 'EXECUTED' AND approved_by IS NOT NULL AND decided_at IS NOT NULL AND executed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS security_approvals_status_expiry_idx
  ON security_approval_requests(status, expires_at);
CREATE INDEX IF NOT EXISTS security_approvals_requester_idx
  ON security_approval_requests(requested_by, created_at DESC);

-- A request can be decided only once. The DB constraint above ensures requester
-- and approver differ; application code must additionally verify both are admins.
