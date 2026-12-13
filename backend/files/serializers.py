from rest_framework import serializers

from folders.models import Folder

from .models import FileItem
from .validators import sanitize_filename


class FileItemSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="original_name", read_only=True)
    folder_name = serializers.SerializerMethodField()
    breadcrumbs = serializers.SerializerMethodField()
    is_previewable = serializers.BooleanField(read_only=True)
    is_text_previewable = serializers.BooleanField(read_only=True)

    class Meta:
        model = FileItem
        fields = [
            "id",
            "name",
            "folder",
            "folder_name",
            "breadcrumbs",
            "size_bytes",
            "mime_type",
            "extension",
            "category",
            "checksum_sha256",
            "is_previewable",
            "is_text_previewable",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_folder_name(self, obj: FileItem) -> str | None:
        return obj.folder.name if obj.folder else None

    def get_breadcrumbs(self, obj: FileItem) -> list[dict]:
        return obj.folder.get_breadcrumbs() if obj.folder else []


class FileUploadSerializer(serializers.Serializer):
    file = serializers.FileField(required=True)
    folder = serializers.UUIDField(required=False, allow_null=True)

    def validate_folder(self, folder_id):
        if folder_id is None:
            return None
        request = self.context["request"]
        folder = Folder.objects.filter(id=folder_id, owner=request.user).first()
        if folder is None:
            raise serializers.ValidationError("Target folder does not exist.")
        return folder


class FileUpdateSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="original_name", max_length=255, required=False)
    folder = serializers.PrimaryKeyRelatedField(
        queryset=Folder.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = FileItem
        fields = ["name", "folder"]

    def validate_name(self, value: str) -> str:
        display_name, _ = sanitize_filename(value)
        return display_name

    def validate_folder(self, folder: Folder | None) -> Folder | None:
        if folder is not None and folder.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Target folder does not exist.")
        return folder


class PresignedFileUrlSerializer(serializers.Serializer):
    url = serializers.URLField()
    filename = serializers.CharField()
    mime_type = serializers.CharField()
    category = serializers.CharField()
    is_previewable = serializers.BooleanField()
    is_text_previewable = serializers.BooleanField()
    expires_in = serializers.IntegerField()
