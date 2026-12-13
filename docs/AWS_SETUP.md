# AWS Infrastructure Integration

FileVault reuses the existing Terraform-provisioned AWS environment in `infra/` without altering or recreating any resources.

## Existing Resources Reused

| Resource | Details | How FileVault Connects |
|---|---|---|
| **EC2** | `3.110.168.84`, `t3.micro`, Ubuntu 24.04, 8 GB gp3 | Hosts Docker Compose (`backend` + `nginx` containers) |
| **IAM Profile** | `project-ec2-profile` → `project-ec2-s3-role` | `boto3` automatically acquires temporary credentials via EC2 IMDSv2 (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` omitted in prod) |
| **S3 Bucket** | `project-storage-e78f2963` (`ap-south-1`, private, AES-256) | Private per-user keys `users/{user_id}/{file_uuid}/{filename}`; accessed via `boto3` and 120s presigned `GET` URLs |
| **RDS PostgreSQL** | `terraform-project-db.crc0mis2k7zh.ap-south-1.rds.amazonaws.com:5432`, DB `projectdb` | Private VPC connection from EC2 security group (`POSTGRES_SSLMODE=require`) |

## Why No S3 CORS Is Required

The existing Terraform S3 bucket has public access fully blocked and no CORS policy configured. FileVault is engineered to work cleanly with this setup:
- **Uploads** stream through Django (`POST /api/files/upload/`) to S3 via `boto3`, enforcing size, extension, Pillow image verification, and quota transactions before persisting.
- **Downloads, Images, PDFs, Audio, and Video** use short-lived presigned `GET` URLs rendered natively by the browser.
- **Text/Code Previews** stream safely via `GET /api/files/{id}/content/` without cross-origin browser `fetch()` to S3.
