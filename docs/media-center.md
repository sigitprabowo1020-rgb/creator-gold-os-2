# MEDIA CENTER — implementation notes

## Scope in this change
- Adds a member-only media API to the Express backend.
- Uses the existing PostgreSQL session cookie as the identity source.
- Stores file bytes in the existing private Supabase Storage buckets:
  - `creator-photos`: JPEG, PNG, WebP, GIF; maximum 10 MiB.
  - `creator-videos`: MP4, WebM, MOV; maximum 50 MiB.
- Adds a metadata table in the backend application's PostgreSQL database.
- Issues a short-lived signed upload URL only after authenticating the member.
- Restricts every generated object path to the authenticated user's UUID.
- Verifies uploaded object existence, MIME type, and size before recording metadata.
- Provides owner-scoped listing, short-lived private viewing URLs, and deletion.

## Important identity boundary
The connected Supabase project currently has creator tables whose foreign keys point to `auth.users`. This backend currently authenticates members in its own PostgreSQL `users` table. These identities are not interchangeable. This implementation deliberately uses the backend's session and a server-only Supabase secret to create signed URLs; it does not write rows into `public.creator_content` or pretend a backend account is a Supabase Auth user.

## Required server secrets
Set these only in the backend hosting provider's secret/environment settings:
- `SUPABASE_URL=https://<project-ref>.supabase.co`
- `SUPABASE_SECRET_KEY=<Supabase secret key>`

The legacy `SUPABASE_SERVICE_ROLE_KEY` variable is accepted as a compatibility fallback. Never place either secret in browser code, a public environment variable, a screenshot, chat, or GitHub. A publishable/anon key is not a substitute for this server-only secret in this signed-URL design.

## Database migration
Before deploying the backend, apply `db/migrations/004_media_center.sql` to the same PostgreSQL database used by this Express backend (the database containing the `users` table). Do not apply it to the separate Supabase project's database unless the application database is intentionally hosted there and contains the matching `users` table.

## API flow
1. Authenticated client calls `POST /api/media/upload-url` with `mediaType`, `contentType`, and `size`.
2. Server validates the MIME type and size, generates an owner-scoped random path, and returns a signed upload URL.
3. Browser uploads bytes with HTTP PUT to that URL.
4. Client calls `POST /api/media/complete` with the returned bucket/path and optional title.
5. Server checks the object in private Storage and records metadata.
6. `GET /api/media` lists only the signed-in member's records.
7. `GET /api/media/:id/url` issues a five-minute private viewing URL.
8. `DELETE /api/media/:id` removes the owned object and metadata.

## Current limits and production follow-up
- The video limit is currently 50 MiB. Larger files need a resumable/TUS upload flow; do not simply raise the limit without implementing resumable uploads.
- The browser UI uses a single-request upload. This is appropriate for the current 10 MiB photo / 50 MiB video limits but is not a resumable uploader.
- This code has not yet been deployed or tested with a live member account. The backend PostgreSQL migration and server secrets must be configured first.
- Keep bucket visibility private. The service secret bypasses Storage RLS, so the Express ownership checks and random owner-prefixed paths are security-critical.
- Add automated integration tests, malware/content scanning, quota enforcement, moderation, retention/deletion workflows, and observability before public production launch.
- This is a media upload/library feature, not a video streaming or LIVE broadcast service.
