import logging

from django.db import transaction
from django.db.models import Count, F, Sum
from django.db.models.functions import Coalesce
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from accounts.models import UserProfile
from files.models import FileItem
from storage.services import get_storage_service

from .models import Folder
from .serializers import FolderSerializer, FolderTreeItemSerializer

logger = logging.getLogger(__name__)


class FolderViewSet(viewsets.ModelViewSet):
    """CRUD and tree operations for tenant-isolated folders."""

    serializer_class = FolderSerializer
    permission_classes = [permissions.IsAuthenticated]
    search_fields = ["name"]
    ordering_fields = ["name", "created_at", "updated_at"]
    ordering = ["name"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Folder.objects.none()
        qs = Folder.objects.filter(owner=self.request.user).annotate(
            file_count=Count("files", distinct=True),
            subfolder_count=Count("children", distinct=True),
            total_size_bytes=Coalesce(Sum("files__size_bytes"), 0),
        )
        parent_param = self.request.query_params.get("parent")
        if self.action == "list" and parent_param is not None:
            if parent_param in {"", "root", "null"}:
                qs = qs.filter(parent__isnull=True)
            else:
                qs = qs.filter(parent_id=parent_param)
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @extend_schema(
        parameters=[
            OpenApiParameter(
                name="recursive",
                type=bool,
                location=OpenApiParameter.QUERY,
                description="Delete non-empty folder and all nested subfolders/files.",
            )
        ]
    )
    def destroy(self, request, *args, **kwargs):
        folder = self.get_object()
        recursive = request.query_params.get("recursive", "false").lower() in {"1", "true", "yes"}

        descendant_ids = folder.get_descendant_ids()
        has_subfolders = len(descendant_ids) > 1
        files_qs = FileItem.objects.filter(owner=request.user, folder_id__in=descendant_ids)
        has_files = files_qs.exists()

        if (has_subfolders or has_files) and not recursive:
            raise ValidationError(
                {
                    "detail": "Folder is not empty. Pass recursive=true to delete its contents."
                }
            )

        with transaction.atomic():
            s3_keys = list(files_qs.values_list("s3_key", flat=True))
            freed_bytes = files_qs.aggregate(total=Coalesce(Sum("size_bytes"), 0))["total"] or 0

            if s3_keys:
                get_storage_service().delete_objects(s3_keys)

            folder.delete()

            if freed_bytes > 0:
                UserProfile.objects.filter(user=request.user).update(
                    storage_used_bytes=F("storage_used_bytes") - freed_bytes
                )
                # Ensure floor at 0 in case of any historical drift
                UserProfile.objects.filter(user=request.user, storage_used_bytes__lt=0).update(
                    storage_used_bytes=0
                )

        logger.info(
            "User %s deleted folder %s (recursive=%s, objects=%d)",
            request.user.id,
            folder.id,
            recursive,
            len(s3_keys),
        )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(responses={200: FolderTreeItemSerializer(many=True)})
    @action(detail=False, methods=["get"], url_path="tree")
    def tree(self, request):
        """Return all folders owned by the user for sidebar trees and folder pickers."""
        folders = (
            Folder.objects.filter(owner=request.user)
            .annotate(file_count=Count("files", distinct=True))
            .order_by("name")
        )
        serializer = FolderTreeItemSerializer(folders, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)
