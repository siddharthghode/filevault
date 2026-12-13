from django.conf import settings
from django.db.models import Count, Sum
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import UserProfile
from files.models import FileCategory, FileItem
from files.serializers import FileItemSerializer
from folders.models import Folder


class CategoryBreakdownSerializer(serializers.Serializer):
    category = serializers.CharField()
    count = serializers.IntegerField()
    total_bytes = serializers.IntegerField()
    percentage = serializers.FloatField()


class StorageSummarySerializer(serializers.Serializer):
    total_files = serializers.IntegerField()
    total_folders = serializers.IntegerField()
    storage_used_bytes = serializers.IntegerField()
    storage_quota_bytes = serializers.IntegerField()
    storage_remaining_bytes = serializers.IntegerField()
    storage_used_percent = serializers.FloatField()
    breakdown = CategoryBreakdownSerializer(many=True)
    largest_files = FileItemSerializer(many=True)
    recent_uploads = FileItemSerializer(many=True)


class StorageSummaryView(APIView):
    """Return user storage quota usage, file-type breakdown, largest and recent files."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: StorageSummarySerializer})
    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(
            user=request.user,
            defaults={"storage_quota_bytes": settings.DEFAULT_USER_STORAGE_QUOTA_BYTES},
        )

        user_files = FileItem.objects.filter(owner=request.user)
        aggregates = user_files.aggregate(
            total_files=Count("id"),
            total_bytes=Sum("size_bytes"),
        )
        total_files = aggregates["total_files"] or 0
        total_bytes = aggregates["total_bytes"] or 0

        # Keep profile counter aligned if needed without failing read
        if profile.storage_used_bytes != total_bytes:
            profile.storage_used_bytes = total_bytes
            profile.save(update_fields=["storage_used_bytes", "updated_at"])

        total_folders = Folder.objects.filter(owner=request.user).count()

        grouped = {
            row["category"]: row
            for row in user_files.values("category").annotate(
                count=Count("id"),
                total_bytes=Sum("size_bytes"),
            )
        }

        breakdown = []
        for cat_value, _label in FileCategory.choices:
            row = grouped.get(cat_value)
            cat_bytes = (row["total_bytes"] or 0) if row else 0
            cat_count = (row["count"] or 0) if row else 0
            pct = round((cat_bytes / total_bytes) * 100.0, 2) if total_bytes > 0 else 0.0
            breakdown.append(
                {
                    "category": cat_value,
                    "count": cat_count,
                    "total_bytes": cat_bytes,
                    "percentage": pct,
                }
            )

        largest_files = user_files.select_related("folder").order_by("-size_bytes", "-created_at")[:5]
        recent_uploads = user_files.select_related("folder").order_by("-created_at")[:6]

        return Response(
            {
                "total_files": total_files,
                "total_folders": total_folders,
                "storage_used_bytes": profile.storage_used_bytes,
                "storage_quota_bytes": profile.storage_quota_bytes,
                "storage_remaining_bytes": profile.storage_remaining_bytes,
                "storage_used_percent": profile.storage_used_percent,
                "breakdown": breakdown,
                "largest_files": FileItemSerializer(largest_files, many=True).data,
                "recent_uploads": FileItemSerializer(recent_uploads, many=True).data,
            },
            status=status.HTTP_200_OK,
        )
