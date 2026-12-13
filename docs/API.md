# FileVault REST API Reference

Interactive OpenAPI documentation is served automatically when the backend is running:
- **Swagger UI:** `/api/docs/`
- **ReDoc:** `/api/redoc/`
- **OpenAPI YAML/JSON Schema:** `/api/schema/`

## Authentication Header

Protected endpoints require a JWT Bearer token:
```http
Authorization: Bearer <access_token>
```

All error responses use a consistent JSON envelope:
```json
{
  "error": {
    "code": "validation_error",
    "message": "Human-readable summary",
    "details": {}
  }
}
```

## Endpoints

### System
- `GET /api/health/` — Public health and PostgreSQL connectivity check.

### Authentication & Accounts
- `POST /api/auth/google/` — Body: `{ "credential": "<google_id_token>" }`. Verifies OIDC token and returns `{ access, refresh, user }`, setting `httpOnly` `filevault_refresh` cookie.
- `POST /api/auth/refresh/` — Rotates refresh token (from cookie or body `{ "refresh": "..." }`) and returns `{ access, refresh, user }`.
- `POST /api/auth/logout/` — Blacklists refresh token and clears refresh cookie.
- `GET /api/accounts/me/` — Returns authenticated user profile & storage quota.
- `PATCH /api/accounts/me/` — Updates `first_name` and `last_name`.

### Folders
- `GET /api/folders/` — List user folders (`?parent=root|<uuid>&search=...&ordering=...`).
- `POST /api/folders/` — Create folder (`{ "name": "...", "parent": "<uuid|null>" }`).
- `GET /api/folders/tree/` — Flat list of all user folders for navigation trees & move pickers.
- `GET /api/folders/{id}/` — Retrieve folder metadata and breadcrumbs.
- `PATCH /api/folders/{id}/` — Rename or move folder (enforces cycle prevention).
- `DELETE /api/folders/{id}/` — Delete empty folder, or pass `?recursive=true` to delete nested folders, files, and S3 objects atomically.

### Files
- `GET /api/files/` — Paginated file listing (`?folder=root|<uuid>&category=...&search=...&ordering=...&page=...`).
- `POST /api/files/upload/` — Multipart upload (`file`, optional `folder`). Validates type, size, filename safety, and quota.
- `GET /api/files/recent/` — Returns the 30 most recent uploads for the user.
- `GET /api/files/{id}/` — Retrieve file metadata (never exposes internal `s3_key`).
- `PATCH /api/files/{id}/` — Rename (`name`) or move (`folder`).
- `DELETE /api/files/{id}/` — Delete metadata, decrement storage usage, and remove S3 object.
- `GET /api/files/{id}/download/` — Returns short-lived presigned `GET` URL (`Content-Disposition: attachment`).
- `GET /api/files/{id}/preview/` — Returns short-lived presigned `GET` URL (`Content-Disposition: inline`).
- `GET /api/files/{id}/content/` — Streams UTF-8 text for code/text previews (max 2 MB) without requiring S3 CORS.

### Storage Analytics
- `GET /api/storage/summary/` — Returns total counts, quota usage, category breakdown, largest files, and recent uploads.
