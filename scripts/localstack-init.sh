#!/bin/sh
set -e
BUCKET="${AWS_STORAGE_BUCKET_NAME:-project-storage-e78f2963}"
awslocal s3api head-bucket --bucket "$BUCKET" 2>/dev/null || awslocal s3 mb "s3://$BUCKET"
echo "LocalStack S3 bucket '$BUCKET' ready."
