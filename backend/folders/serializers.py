import re

from rest_framework import serializers

from .models import Folder

INVALID_FOLDER_CHARS_RE = re.compile(r'[<>:"/\\|?*\x00-\x1f]')


def validate_folder_name(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise serializers.ValidationError("Folder name cannot be empty.")
    if cleaned in {".", ".."}:
        raise serializers.ValidationError("Invalid folder name.")
    if INVALID_FOLDER_CHARS_RE.search(cleaned):
        raise serializers.ValidationError("Folder name contains invalid characters.")
    if len(cleaned) > 120:
        raise serializers.ValidationError("Folder name cannot exceed 120 characters.")
    return cleaned


class FolderBreadcrumbSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()


class FolderSerializer(serializers.ModelSerializer):
    file_count = serializers.IntegerField(read_only=True, default=0)
    subfolder_count = serializers.IntegerField(read_only=True, default=0)
    total_size_bytes = serializers.IntegerField(read_only=True, default=0)
    breadcrumbs = serializers.SerializerMethodField()

    class Meta:
        model = Folder
        fields = [
            "id",
            "name",
            "parent",
            "file_count",
            "subfolder_count",
            "total_size_bytes",
            "breadcrumbs",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "breadcrumbs"]

    def get_breadcrumbs(self, obj: Folder) -> list[dict]:
        return obj.get_breadcrumbs()

    def validate_name(self, value: str) -> str:
        return validate_folder_name(value)

    def validate_parent(self, parent: Folder | None) -> Folder | None:
        request = self.context.get("request")
        if parent is not None and request is not None:
            if parent.owner_id != request.user.id:
                raise serializers.ValidationError("Parent folder does not exist.")
            if self.instance is not None:
                if parent.id == self.instance.id:
                    raise serializers.ValidationError("A folder cannot be its own parent.")
                descendant_ids = set(self.instance.get_descendant_ids())
                if parent.id in descendant_ids:
                    raise serializers.ValidationError(
                        "Cannot move a folder into one of its subfolders."
                    )
        return parent

    def validate(self, attrs: dict) -> dict:
        request = self.context["request"]
        name = attrs.get("name", self.instance.name if self.instance else None)
        parent = attrs.get("parent", self.instance.parent if self.instance else None)

        qs = Folder.objects.filter(owner=request.user, parent=parent, name__iexact=name)
        if self.instance is not None:
            qs = qs.exclude(id=self.instance.id)
        if qs.exists():
            raise serializers.ValidationError(
                {"name": "A folder with this name already exists in this location."}
            )
        return attrs


class FolderTreeItemSerializer(serializers.ModelSerializer):
    file_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Folder
        fields = ["id", "name", "parent", "file_count", "created_at"]
