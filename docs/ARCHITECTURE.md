# FileVault Architecture

## High-Level Topology

```text
Browser (React + TypeScript + Vite SPA)
   │
   ├──► Google Identity Services (OIDC ID Token)
   │
   ▼
Nginx (:80 / :8080)
   ├── /          ──► Static Vite Bundle (Prod) / Vite Dev Server (Dev)
   ├── /health/   ──► Django HealthCheckView
   └── /api/*     ──► Django + DRF + Gunicorn
                         ├── accounts  (User, UserProfile, Google OIDC, SimpleJWT)
                         ├── folders   (Folder hierarchy, breadcrumbs, recursive delete)
                         ├── files     (Upload validation, FileItem metadata, presigned URLs)
                         └── storage   (S3StorageService via boto3, quota analytics)
                               │
                               ├──► PostgreSQL (Local Container / AWS RDS)
                               └──► S3 Storage (LocalStack S3 / AWS S3 via EC2 IAM Role)
```

## Backend Module Responsibilities

- **`common`:** `UUIDTimeStampedModel` abstract base model, standardized `{ "error": { "code", "message", "details" } }` exception handler, pagination, and `/api/health/` readiness check.
- **`accounts`:** UUID-keyed custom `User`, `UserProfile` (binding `google_sub` and tracking `storage_quota_bytes` / `storage_used_bytes`), Google ID token verifier, and SimpleJWT cookie/bearer endpoints.
- **`folders`:** `Folder` self-referential tree with uniqueness constraints per `(owner, parent, name)`, cycle checks, breadcrumb builder, and transactional recursive deletion.
- **`files`:** `FileItem` metadata store, filename sanitization (anti-traversal), extension/MIME/Pillow validation, SHA-256 hashing, quota locking via `select_for_update()`, compensating S3 cleanup on DB failure, and short-lived presigned URL generation.
- **`storage`:** `S3StorageService` encapsulating `boto3` (default IAM role credential chain in production, LocalStack endpoint in local dev) and `StorageSummaryView` analytics.

## Database Schema Overview

- `accounts_user`: `id (UUID PK)`, `email (unique)`, `username`, `first_name`, `last_name`, `is_active`, `date_joined`
- `accounts_userprofile`: `id (UUID PK)`, `user_id (1:1)`, `google_sub (unique)`, `avatar_url`, `storage_quota_bytes`, `storage_used_bytes`
- `folders_folder`: `id (UUID PK)`, `owner_id`, `parent_id (nullable self-FK)`, `name`, `created_at`, `updated_at`
- `files_fileitem`: `id (UUID PK)`, `owner_id`, `folder_id (nullable FK)`, `original_name`, `sanitized_name`, `s3_key (unique, private)`, `size_bytes`, `mime_type`, `extension`, `category`, `checksum_sha256`, `created_at`, `updated_at`
