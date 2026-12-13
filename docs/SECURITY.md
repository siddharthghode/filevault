# Security Architecture & Controls

## Identity & Session Security
- **Server-side OIDC verification:** Google ID tokens are validated with `google-auth` (`verify_oauth2_token`) checking signature, audience (`GOOGLE_OAUTH_CLIENT_ID`), issuer, expiry, and `email_verified`.
- **No password surface:** Accounts provisioned via Google OIDC use `set_unusable_password()`.
- **Short-lived JWT + Rotating Refresh Cookie:** Access tokens expire after 15 minutes and stay in JS memory (never `localStorage`). Refresh tokens are stored in an `httpOnly`, `SameSite=Lax` cookie, rotated on every refresh, and blacklisted on rotation or logout.

## Tenant Isolation
- Every query in `FolderViewSet`, `FileViewSet`, and `StorageSummaryView` filters strictly by `owner=request.user`.
- Cross-tenant resource IDs return `404 Not Found` (preventing ID enumeration) or `400 Bad Request` on invalid parent/folder assignments.
- S3 objects are stored under `users/{user_id}/{file_uuid}/{sanitized_filename}` inside a private bucket with all public access blocked.

## Upload & Storage Controls
- **Path traversal prevention:** Filenames containing `..`, `/`, `\`, or null bytes are rejected; S3 keys use sanitized characters and UUID prefixes.
- **File type & integrity validation:** Blocks executable extensions (`.exe`, `.bat`, `.ps1`, `.msi`, `.dll`, etc.), enforces a 50 MB max size limit, and verifies raster images using Pillow.
- **Transactional quota enforcement:** `UserProfile` row locking (`select_for_update`) prevents concurrent uploads from exceeding quota; if DB persistence fails after S3 upload, a compensating `delete_object` cleans up orphaned S3 data.
- **Short-lived presigned URLs:** Download and preview URLs expire in 120 seconds and are never persisted or exposed with internal S3 keys in list serializers.
