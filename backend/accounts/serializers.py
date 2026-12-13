from rest_framework import serializers

from .models import User, UserProfile


class GoogleAuthSerializer(serializers.Serializer):
    credential = serializers.CharField(required=True, allow_blank=False, write_only=True)


class TokenRefreshRequestSerializer(serializers.Serializer):
    refresh = serializers.CharField(required=False, allow_blank=False)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(required=False, allow_blank=False)


class UserProfileSerializer(serializers.ModelSerializer):
    storage_remaining_bytes = serializers.IntegerField(read_only=True)
    storage_used_percent = serializers.FloatField(read_only=True)

    class Meta:
        model = UserProfile
        fields = [
            "avatar_url",
            "storage_quota_bytes",
            "storage_used_bytes",
            "storage_remaining_bytes",
            "storage_used_percent",
        ]
        read_only_fields = fields


class UserAccountSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "date_joined",
            "profile",
        ]
        read_only_fields = ["id", "email", "date_joined", "profile", "full_name"]

    def get_full_name(self, obj: User) -> str:
        full = f"{obj.first_name} {obj.last_name}".strip()
        return full or obj.email.split("@")[0]


class AccountUpdateSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["first_name", "last_name"]
