import logging
import uuid

from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle

from accounts.models import UserProfile
from common.exceptions import StorageQuotaExceededError
from storage.services import get_storage_service

from .models import FileItem
from .serializers import (
    FileItemSerializer,
    FileUpdateSerializer,
    FileUploadSerializer,
    PresignedFileUrlSerializer,
)
from .validators import validate_uploaded_file

logger = logging.getLogger(__name__)

MAX_TEXT_PREVIEW_BYTES = 2 * 1024 * 1024


class UploadRateThrottle(UserRateThrottle):
    scope = "upload"


class FileViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """REST API for tenant-isolated file management, upload, download, and preview."""

    permission_classes = [permissions.IsAuthenticated]
    search_fields = ["original_name", "mime_type", "extension"]
    ordering_fields = ["created_at", "updated_at", "original_name", "size_bytes"]
    ordering = ["-created_at"]

    def get_serializer_class(self):
        if self.action in {"update", "partial_update"}:
            return FileUpdateSerializer
        if self.action == "upload":
            return FileUploadSerializer
        return FileItemSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return FileItem.objects.none()
        qs = FileItem.objects.filter(owner=self.request.user).select_related("folder")
        if self.action == "list":
            folder_param = self.request.query_params.get("folder")
            if folder_param is not None:
                if folder_param in {"", "root", "null"}:
                    qs = qs.filter(folder__isnull=True)
                else:
                    qs = qs.filter(folder_id=folder_param)

            category_param = self.request.query_params.get("category")
            if category_param and category_param != "all":
                qs = qs.filter(category=category_param)
        return qs

    @extend_schema(
        request=FileUploadSerializer,
        responses={201: FileItemSerializer},
    )
    @action(
        detail=False,
        methods=["post"],
        url_path="upload",
        parser_classes=[MultiPartParser, FormParser],
        throttle_classes=[UploadRateThrottle],
    )
    def upload(self, request):
        serializer = FileUploadSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        uploaded_file = serializer.validated_data["file"]
        target_folder = serializer.validated_data.get("folder")
        meta = validate_uploaded_file(uploaded_file)

        file_uuid = uuid.uuid4()
        s3_key = f"users/{request.user.id}/{file_uuid}/{meta['safe_s3_name']}"
        storage = get_storage_service()

        # Lock user profile and enforce quota before S3 upload
        with transaction.atomic():
            profile, _ = UserProfile.objects.select_for_update().get_or_create(
                user=request.user,
                defaults={"storage_quota_bytes": settings.DEFAULT_USER_STORAGE_QUOTA_BYTES},
            )
            if profile.storage_used_bytes + meta["size_bytes"] > profile.storage_quota_bytes:
                raise StorageQuotaExceededError(
                    "Uploading this file would exceed your available storage quota."
                )

        # Perform S3 upload outside long DB lock, then commit metadata atomically with compensating delete
        storage.upload_fileobj(uploaded_file, s3_key, meta["mime_type"])
        try:
            with transaction.atomic():
                profile = UserProfile.objects.select_for_update().get(user=request.user)
                if profile.storage_used_bytes + meta["size_bytes"] > profile.storage_quota_bytes:
                    raise StorageQuotaExceededError(
                        "Uploading this file would exceed your available storage quota."
                    )

                file_item = FileItem.objects.create(
                    id=file_uuid,
                    owner=request.user,
                    folder=target_folder,
                    original_name=meta["display_name"],
                    sanitized_name=meta["safe_s3_name"],
                    s3_key=s3_key,
                    size_bytes=meta["size_bytes"],
                    mime_type=meta["mime_type"],
                    extension=meta["extension"],
                    category=meta["category"],
                    checksum_sha256=meta["checksum_sha256"],
                )
                UserProfile.objects.filter(pk=profile.pk).update(
                    storage_used_bytes=F("storage_used_bytes") + meta["size_bytes"]
                )
        except Exception:
            # Clean up orphaned S3 object if database commit failed
            try:
                storage.delete_object(s3_key)
            except Exception as cleanup_exc:
                logger.error("Failed S3 rollback cleanup for %s: %s", s3_key, cleanup_exc)
            raise

        file_item.refresh_from_db()
        logger.info("User %s uploaded file %s (%d bytes)", request.user.id, file_item.id, file_item.size_bytes)
        return Response(FileItemSerializer(file_item).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, *args, **kwargs):
        file_item = self.get_object()
        s3_key = file_item.s3_key
        size_bytes = file_item.size_bytes
        storage = get_storage_service()

        with transaction.atomic():
            storage.delete_object(s3_key)
            file_item.delete()
            UserProfile.objects.filter(user=request.user).update(
                storage_used_bytes=F("storage_used_bytes") - size_bytes
            )
            UserProfile.objects.filter(user=request.user, storage_used_bytes__lt=0).update(
                storage_used_bytes=0
            )

        logger.info("User %s deleted file %s", request.user.id, file_item.id)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(responses={200: FileItemSerializer(many=True)})
    @action(detail=False, methods=["get"], url_path="recent")
    def recent(self, request):
        files = (
            FileItem.objects.filter(owner=request.user)
            .select_related("folder")
            .order_by("-created_at")[:30]
        )
        return Response(FileItemSerializer(files, many=True).data, status=status.HTTP_200_OK)

    @extend_schema(responses={200: PresignedFileUrlSerializer})
    @action(detail=True, methods=["get"], url_path="download")
    def download(self, request, pk=None):
        file_item = self.get_object()
        storage = get_storage_service()
        if not storage.object_exists(file_item.s3_key):
            raise NotFound("File object could not be found in cloud storage.")

        url = storage.generate_presigned_get_url(
            s3_key=file_item.s3_key,
            filename=file_item.original_name,
            content_type=file_item.mime_type,
            disposition="attachment",
        )
        return Response(
            {
                "url": url,
                "filename": file_item.original_name,
                "mime_type": file_item.mime_type,
                "category": file_item.category,
                "is_previewable": file_item.is_previewable,
                "is_text_previewable": file_item.is_text_previewable,
                "expires_in": settings.PRESIGNED_URL_EXPIRY_SECONDS,
            },
            status=status.HTTP_200_OK,
        )

    @extend_schema(responses={200: PresignedFileUrlSerializer})
    @action(detail=True, methods=["get"], url_path="preview")
    def preview(self, request, pk=None):
        file_item = self.get_object()
        if not file_item.is_previewable:
            raise ValidationError("Preview is not supported for this file type.")

        storage = get_storage_service()
        if not storage.object_exists(file_item.s3_key):
            raise NotFound("File object could not be found in cloud storage.")

        url = storage.generate_presigned_get_url(
            s3_key=file_item.s3_key,
            filename=file_item.original_name,
            content_type=file_item.mime_type,
            disposition="inline",
        )
        return Response(
            {
                "url": url,
                "filename": file_item.original_name,
                "mime_type": file_item.mime_type,
                "category": file_item.category,
                "is_previewable": file_item.is_previewable,
                "is_text_previewable": file_item.is_text_previewable,
                "expires_in": settings.PRESIGNED_URL_EXPIRY_SECONDS,
            },
            status=status.HTTP_200_OK,
        )

    @extend_schema(responses={200: OpenApiTypes.STR})
    @action(detail=True, methods=["get"], url_path="content")
    def content(self, request, pk=None):
        """Safely stream text/code file contents for inline preview without needing S3 CORS."""
        file_item = self.get_object()
        if not file_item.is_text_previewable:
            raise ValidationError("Text preview is not supported for this file type.")
        if file_item.size_bytes > MAX_TEXT_PREVIEW_BYTES:
            raise ValidationError("File is too large for inline text preview. Please download instead.")

        storage = get_storage_service()
        if not storage.object_exists(file_item.s3_key):
            raise NotFound("File object could not be found in cloud storage.")

        text = storage.read_text_object(file_item.s3_key, MAX_TEXT_PREVIEW_BYTES)
        return HttpResponse(text, content_type="text/plain; charset=utf-8")
