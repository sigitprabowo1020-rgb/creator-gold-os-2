-- MEDIA CENTER metadata for the app's PostgreSQL identity system.
-- File bytes remain in private Supabase Storage buckets.
CREATE TABLE IF NOT EXISTS media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  bucket TEXT NOT NULL CHECK (bucket IN ('creator-photos','creator-videos')),
  path TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  media_type TEXT NOT NULL CHECK (media_type IN ('image','video')),
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (media_type = 'image' AND bucket = 'creator-photos'
      AND mime_type IN ('image/jpeg','image/png','image/webp','image/gif')
      AND size_bytes <= 10485760)
    OR
    (media_type = 'video' AND bucket = 'creator-videos'
      AND mime_type IN ('video/mp4','video/webm','video/quicktime')
      AND size_bytes <= 52428800)
  )
);
CREATE INDEX IF NOT EXISTS media_assets_user_created_idx
  ON media_assets(user_id, created_at DESC);
