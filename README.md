# FileVault — Personal Cloud Storage Platform

FileVault is a production-oriented personal cloud storage application built with **React + TypeScript + Vite**, **Django + Django REST Framework**, **PostgreSQL**, and **Amazon S3**, using **Google OpenID Connect** authentication and **SimpleJWT** session management.

---

## Key Capabilities

- **Google OIDC Authentication:** Server-side verification of Google ID token signature, issuer, audience, expiry, and `email_verified`, paired with rotating SimpleJWT access & `httpOnly` refresh tokens.
- **Private S3 File Storage:** Per-user tenant prefixes (`users/{user_id}/{file_uuid}/{filename}`), AES-256 encryption at rest, SHA-256 integrity checksums, and short-lived SigV4 presigned download/preview URLs.
- **Folder Organization:** Hierarchical nested folders with breadcrumb navigation, duplicate-name checks, cycle prevention, and safe recursive deletion.
- **File Explorer & Preview:** Grid and list views, search, sorting, category filtering, drag-and-drop multi-file uploads with progress tracking, and inline previews for images, PDFs, audio, video, and code/text files.
- **Storage Analytics:** Real-time storage quota tracking, file-type distribution charts, and largest-file cleanup tools.

---

## Project Structure

```text
filevault/
├── infra/                   # Existing Terraform AWS infrastructure (preserved)
├── backend/                 # Django modular monolith
│   ├── config/              # Settings (base/local/production/test) & URLs
│   ├── common/              # Base UUID models, pagination, error envelope, health check
│   ├── accounts/            # Custom User, UserProfile, Google OIDC + JWT auth
│   ├── folders/             # Hierarchical Folder CRUD & tree endpoints
│   ├── files/               # Upload validation, FileItem CRUD, presigned download/preview
│   ├── storage/             # boto3 S3 wrapper & storage usage analytics
│   └── tests/               # pytest-django test suite
├── frontend/                # React + TypeScript + Tailwind + shadcn/ui SPA
├── nginx/                   # Local & production Nginx reverse proxy configs
├── docs/                    # Architecture, API, Auth, AWS, Security & Deployment guides
├── docker-compose.yml       # Local development stack (Postgres, LocalStack S3, Backend, Frontend, Nginx)
├── docker-compose.prod.yml  # Production EC2 stack (Backend + Nginx serving built SPA)
└── .env.example             # Environment variable template
```

---

## Quick Start (Local Docker Compose)

1. **Create your local environment file:**
   ```bash
   cp .env.example .env
   ```
   Set a random `DJANGO_SECRET_KEY` and add your Google OAuth Web Client ID to `GOOGLE_OAUTH_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`.

2. **Start the full stack:**
   ```bash
   docker compose up --build
   ```

3. **Access FileVault:**
   - **Application (via Nginx):** `http://localhost:8080`
   - **Frontend Dev Server (direct):** `http://localhost:5173`
   - **Swagger / OpenAPI Docs:** `http://localhost:8080/api/docs/`
   - **Health Check:** `http://localhost:8080/health/`
   - **LocalStack S3 Endpoint:** `http://localhost:4566`

---

## Documentation Index

- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Google OIDC & JWT Authentication](docs/AUTHENTICATION.md)
- [AWS Infrastructure Integration](docs/AWS_SETUP.md)
- [Local Development Guide](docs/LOCAL_DEVELOPMENT.md)
- [EC2 Deployment Runbook](docs/DEPLOYMENT.md)
- [Security Controls](docs/SECURITY.md)
