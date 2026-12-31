-- ADMIN CONTROL foundation
-- Adds least-privilege permission definitions and explicit user grants.
-- This migration is additive: existing users.role and runtime authorization remain unchanged.
CREATE TABLE IF NOT EXISTS admin_permissions (
  permission_key TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_role_permissions (
  role_key TEXT NOT NULL,
  permission_key TEXT NOT NULL REFERENCES admin_permissions(permission_key) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (role_key, permission_key),
  CHECK (role_key IN ('owner','security_admin','support_admin','finance_admin','content_moderator'))
);

CREATE TABLE IF NOT EXISTS admin_user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  role_key TEXT NOT NULL CHECK (role_key IN ('owner','security_admin','support_admin','finance_admin','content_moderator')),
  granted_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  grant_reason TEXT NOT NULL CHECK (length(trim(grant_reason)) BETWEEN 10 AND 1000),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_by UUID REFERENCES users(id) ON DELETE RESTRICT,
  revoked_at TIMESTAMPTZ,
  revoke_reason TEXT,
  CHECK ((revoked_at IS NULL AND revoked_by IS NULL AND revoke_reason IS NULL)
      OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND length(trim(COALESCE(revoke_reason,''))) >= 10))
);

CREATE UNIQUE INDEX IF NOT EXISTS admin_user_roles_one_active_role_idx
  ON admin_user_roles(user_id, role_key) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS admin_user_roles_user_active_idx
  ON admin_user_roles(user_id, revoked_at);

INSERT INTO admin_permissions(permission_key, description) VALUES
 ('member.read','Melihat data anggota sesuai kebutuhan tugas'),
 ('member.suspend.request','Mengajukan penangguhan akun anggota'),
 ('media.review','Meninjau konten media yang dilaporkan'),
 ('media.moderate','Melakukan moderasi konten sesuai kebijakan'),
 ('wallet.read','Melihat catatan dompet dan transaksi'),
 ('wallet.adjust.request','Mengajukan koreksi saldo; tidak dapat menyetujui sendiri'),
 ('withdrawal.review','Meninjau permintaan penarikan'),
 ('withdrawal.approve','Menyetujui penarikan melalui alur persetujuan terpisah'),
 ('subscription.read','Melihat status dan riwayat langganan'),
 ('role.grant.request','Mengajukan pemberian atau pencabutan peran admin'),
 ('security.audit.read','Melihat catatan audit keamanan'),
 ('security.approval.decide','Memutuskan permintaan persetujuan yang bukan diajukan sendiri')
ON CONFLICT (permission_key) DO NOTHING;

-- Seed least-privilege role maps. No user is assigned a role by this migration.
INSERT INTO admin_role_permissions(role_key, permission_key) VALUES
 ('owner','member.read'),('owner','member.suspend.request'),('owner','media.review'),('owner','media.moderate'),
 ('owner','wallet.read'),('owner','wallet.adjust.request'),('owner','withdrawal.review'),('owner','withdrawal.approve'),
 ('owner','subscription.read'),('owner','role.grant.request'),('owner','security.audit.read'),('owner','security.approval.decide'),
 ('security_admin','security.audit.read'),('security_admin','security.approval.decide'),('security_admin','role.grant.request'),
 ('support_admin','member.read'),('support_admin','member.suspend.request'),('support_admin','subscription.read'),
 ('finance_admin','wallet.read'),('finance_admin','wallet.adjust.request'),('finance_admin','withdrawal.review'),('finance_admin','subscription.read'),
 ('content_moderator','media.review'),('content_moderator','media.moderate')
ON CONFLICT (role_key, permission_key) DO NOTHING;
