import uuid
from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models

from common.models import UUIDTimeStampedModel


class User(AbstractUser):
    """Custom FileVault user using UUID primary key and unique email."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, db_index=True)

    REQUIRED_FIELDS = ["email"]

    class Meta:
        ordering = ["-date_joined"]

    def __str__(self) -> str:
        return self.email


class UserProfile(UUIDTimeStampedModel):
    """Extended profile, Google OIDC subject binding, and storage quota tracking."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True, db_index=True)
    avatar_url = models.URLField(max_length=500, blank=True, default="")
    storage_quota_bytes = models.BigIntegerField(
        default=settings.DEFAULT_USER_STORAGE_QUOTA_BYTES
    )
    storage_used_bytes = models.BigIntegerField(default=0)

    class Meta:
        indexes = [
            models.Index(fields=["user"]),
        ]

    @property
    def storage_remaining_bytes(self) -> int:
        return max(self.storage_quota_bytes - self.storage_used_bytes, 0)

    @property
    def storage_used_percent(self) -> float:
        if self.storage_quota_bytes <= 0:
            return 0.0
        return round(min((self.storage_used_bytes / self.storage_quota_bytes) * 100.0, 100.0), 2)

    def __str__(self) -> str:
        return f"Profile({self.user.email})"
