# EC2 Production Deployment Runbook

> **Note:** Do not deploy until explicitly authorized. Ensure you do **not** modify `infra/` Terraform resources.

## Host Constraints (`t3.micro` — 1 GiB RAM, 8 GiB Disk)

Because the EC2 instance has `1 GiB` RAM and an `8 GiB` root EBS volume:
1. Configure a `1 GB` or `2 GB` swapfile on Ubuntu 24.04 before building Docker images on the instance (or build images in CI / push to a registry).
2. `docker-compose.prod.yml` runs only 2 containers (`backend` with Gunicorn 2 workers and `nginx` serving static Vite build assets).
3. Periodically prune unused Docker build cache (`docker system prune -f`).

## Step-by-Step Deployment

1. **Install Docker & Docker Compose on EC2** (`ubuntu@3.110.168.84`).
2. **Clone repository** onto the EC2 host (excluding local `.env` and secrets).
3. **Create `.env.production`** on the EC2 host (never commit to Git):
   ```env
   DJANGO_SETTINGS_MODULE=config.settings.production
   DJANGO_SECRET_KEY=<generate-50+-char-random-secret>
   DJANGO_DEBUG=False
   DJANGO_ALLOWED_HOSTS=3.110.168.84,localhost,127.0.0.1
   CORS_ALLOWED_ORIGINS=http://3.110.168.84
   CSRF_TRUSTED_ORIGINS=http://3.110.168.84

   POSTGRES_DB=projectdb
   POSTGRES_USER=appuser
   POSTGRES_PASSWORD=<your-rds-password>
   POSTGRES_HOST=terraform-project-db.crc0mis2k7zh.ap-south-1.rds.amazonaws.com
   POSTGRES_PORT=5432
   POSTGRES_SSLMODE=require

   GOOGLE_OAUTH_CLIENT_ID=<your-google-client-id>.apps.googleusercontent.com
   VITE_GOOGLE_CLIENT_ID=<your-google-client-id>.apps.googleusercontent.com

   AWS_STORAGE_BUCKET_NAME=project-storage-e78f2963
   AWS_S3_REGION_NAME=ap-south-1
   PRESIGNED_URL_EXPIRY_SECONDS=120
   COOKIE_SECURE=False
   ```
   *(Do NOT set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, or `AWS_S3_ENDPOINT_URL` in production so `boto3` uses the EC2 IAM instance profile `project-ec2-profile`.)*

4. **Start production services:**
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```
5. **Verify health:**
   ```bash
   curl -f http://localhost/health/
   ```
6. **Future HTTPS upgrade:** When attaching a domain and TLS certificate (via ALB or Certbot + port 443), set `COOKIE_SECURE=True` and update `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` to `https://your-domain`.
