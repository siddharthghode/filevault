from django.conf import settings
from django.db import models

from common.models import UUIDTimeStampedModel


class FileCategory(models.TextChoices):
    IMAGE = "image", "Image"
    DOCUMENT = "document", "Document"
    VIDEO = "video", "Video"
    AUDIO = "audio", "Audio"
    ARCHIVE = "archive", "Archive"
    CODE = "code", "Code & Text"
    OTHER = "other", "Other"


PREVIEWABLE_MIME_EXACT = {
    "application/pdf",
    "application/json",
    "application/xml",
    "application/javascript",
    "application/x-yaml",
}

TEXT_PREVIEWABLE_MIME_EXACT = {
    "application/json",
    "application/xml",
    "application/javascript",
    "application/x-yaml",
}


class FileItem(UUIDTimeStampedModel):
    """Metadata for a user-uploaded file stored privately in S3."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="files",
        db_index=True,
    )
    folder = models.ForeignKey(
        "folders.Folder",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="files",
    )
    original_name = models.CharField(max_length=255)
    sanitized_name = models.CharField(max_length=255)
    s3_key = models.CharField(max_length=512, unique=True)
    size_bytes = models.BigIntegerField()
    mime_type = models.CharField(max_length=127)
    extension = models.CharField(max_length=32, blank=True, default="")
    category = models.CharField(
        max_length=32,
        choices=FileCategory.choices,
        default=FileCategory.OTHER,
        db_index=True,
    )
    checksum_sha256 = models.CharField(max_length=64, blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["owner", "folder", "-created_at"]),
            models.Index(fields=["owner", "category"]),
            models.Index(fields=["owner", "-created_at"]),
            models.Index(fields=["owner", "original_name"]),
        ]

    @property
    def is_previewable(self) -> bool:
        if self.mime_type.startswith(("image/", "text/", "audio/", "video/")):
            return True
        return self.mime_type in PREVIEWABLE_MIME_EXACT

    @property
    def is_text_previewable(self) -> bool:
        return self.mime_type.startswith("text/") or self.mime_type in TEXT_PREVIEWABLE_MIME_EXACT

    def __str__(self) -> str:
        return f"{self.original_name} ({self.owner_id})"
