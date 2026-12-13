# Local Development Guide

## Prerequisites

- Docker & Docker Compose (`docker compose version`)
- Optional for host-only frontend tooling: Node.js 20+

## Running Locally with Docker Compose

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Update `.env`:
   - Set a unique `DJANGO_SECRET_KEY`.
   - Set `GOOGLE_OAUTH_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` if testing Google Sign-In locally.
3. Build and start all services (`postgres`, `localstack`, `backend`, `frontend`, `nginx`):
   ```bash
   docker compose up --build
   ```
4. Open `http://localhost:8080`.

## Running Backend Tests (`pytest`)

Against in-memory SQLite (fast unit/API suite):
```bash
docker compose run --rm --no-deps --entrypoint "" \
  -e DJANGO_SETTINGS_MODULE=config.settings.test \
  -e USE_SQLITE_FOR_TESTS=1 \
  backend pytest -v
```

Against Docker PostgreSQL:
```bash
docker compose exec -e DJANGO_SETTINGS_MODULE=config.settings.test backend pytest -v
```

## Running Frontend Checks

```bash
cd frontend
npm install
npm run typecheck
npm run lint
npm run build
```
