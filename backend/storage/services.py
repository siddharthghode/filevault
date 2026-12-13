import logging
from typing import BinaryIO
from urllib.parse import quote

import boto3
from botocore.client import Config
from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings

from common.exceptions import ServiceUnavailableError

logger = logging.getLogger(__name__)


class S3StorageService:
    """Wrapper around boto3 S3 client supporting EC2 IAM roles in prod and LocalStack locally."""

    def __init__(self) -> None:
        self.bucket_name = settings.AWS_STORAGE_BUCKET_NAME
        self.region_name = settings.AWS_S3_REGION_NAME
        self.endpoint_url = settings.AWS_S3_ENDPOINT_URL
        self.public_endpoint_url = settings.AWS_S3_PUBLIC_ENDPOINT_URL

    def _build_client(self, endpoint_url: str | None = None):
        client_kwargs: dict = {
            "region_name": self.region_name,
            "config": Config(
                signature_version="s3v4",
                s3={"addressing_style": "path" if endpoint_url else "auto"},
            ),
        }
        if endpoint_url:
            client_kwargs["endpoint_url"] = endpoint_url
            client_kwargs["use_ssl"] = settings.AWS_S3_USE_SSL
            if settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
                client_kwargs["aws_access_key_id"] = settings.AWS_ACCESS_KEY_ID
                client_kwargs["aws_secret_access_key"] = settings.AWS_SECRET_ACCESS_KEY
        return boto3.client("s3", **client_kwargs)

    @property
    def client(self):
        return self._build_client(self.endpoint_url)

    @property
    def presign_client(self):
        return self._build_client(self.public_endpoint_url or self.endpoint_url)

    def upload_fileobj(self, file_obj: BinaryIO, s3_key: str, content_type: str) -> None:
        extra_args: dict = {"ContentType": content_type}
        if not self.endpoint_url:
            # Real AWS S3: explicitly enforce AES256 server-side encryption
            extra_args["ServerSideEncryption"] = "AES256"

        try:
            file_obj.seek(0)
            self.client.upload_fileobj(
                file_obj,
                self.bucket_name,
                s3_key,
                ExtraArgs=extra_args,
            )
        except (ClientError, BotoCoreError) as exc:
            logger.error("S3 upload failed for key %s: %s", s3_key, exc)
            raise ServiceUnavailableError("Failed to store file in cloud storage.") from exc

    def object_exists(self, s3_key: str) -> bool:
        try:
            self.client.head_object(Bucket=self.bucket_name, Key=s3_key)
            return True
        except ClientError as exc:
            error_code = exc.response.get("Error", {}).get("Code", "")
            if error_code in {"404", "NoSuchKey", "NotFound"}:
                return False
            logger.error("S3 head_object failed for key %s: %s", s3_key, exc)
            raise ServiceUnavailableError("Failed to verify file in cloud storage.") from exc
        except BotoCoreError as exc:
            logger.error("S3 head_object error for key %s: %s", s3_key, exc)
            raise ServiceUnavailableError("Failed to verify file in cloud storage.") from exc

    def generate_presigned_get_url(
        self,
        s3_key: str,
        filename: str,
        content_type: str,
        disposition: str = "attachment",
        expires_in: int | None = None,
    ) -> str:
        ttl = expires_in or settings.PRESIGNED_URL_EXPIRY_SECONDS
        safe_quoted = quote(filename)
        content_disposition = f"{disposition}; filename*=UTF-8''{safe_quoted}"

        try:
            return self.presign_client.generate_presigned_url(
                ClientMethod="get_object",
                Params={
                    "Bucket": self.bucket_name,
                    "Key": s3_key,
                    "ResponseContentDisposition": content_disposition,
                    "ResponseContentType": content_type,
                },
                ExpiresIn=ttl,
            )
        except (ClientError, BotoCoreError) as exc:
            logger.error("S3 presigned URL generation failed for key %s: %s", s3_key, exc)
            raise ServiceUnavailableError("Failed to generate secure file URL.") from exc

    def delete_object(self, s3_key: str) -> None:
        try:
            self.client.delete_object(Bucket=self.bucket_name, Key=s3_key)
        except (ClientError, BotoCoreError) as exc:
            logger.error("S3 delete failed for key %s: %s", s3_key, exc)
            raise ServiceUnavailableError("Failed to remove file from cloud storage.") from exc

    def delete_objects(self, s3_keys: list[str]) -> None:
        if not s3_keys:
            return
        try:
            for start in range(0, len(s3_keys), 1000):
                batch = s3_keys[start : start + 1000]
                self.client.delete_objects(
                    Bucket=self.bucket_name,
                    Delete={"Objects": [{"Key": key} for key in batch], "Quiet": True},
                )
        except (ClientError, BotoCoreError) as exc:
            logger.error("S3 batch delete failed: %s", exc)
            raise ServiceUnavailableError("Failed to remove files from cloud storage.") from exc

    def read_text_object(self, s3_key: str, max_bytes: int) -> str:
        try:
            obj = self.client.get_object(Bucket=self.bucket_name, Key=s3_key)
            raw_bytes = obj["Body"].read(max_bytes + 1)
            return raw_bytes[:max_bytes].decode("utf-8", errors="replace")
        except (ClientError, BotoCoreError) as exc:
            logger.error("S3 get_object failed for key %s: %s", s3_key, exc)
            raise ServiceUnavailableError("Failed to read file content from cloud storage.") from exc


def get_storage_service() -> S3StorageService:
    return S3StorageService()
