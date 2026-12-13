import uuid
from unittest.mock import MagicMock

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import UserProfile

User = get_user_model()


@pytest.fixture
def make_user(db):
    def _factory(email: str, first_name: str = "Test", last_name: str = "User", quota_bytes: int = 1024 * 1024 * 100):
        user = User.objects.create(
            username=f"test_{uuid.uuid4().hex[:12]}",
            email=email,
            first_name=first_name,
            last_name=last_name,
        )
        user.set_unusable_password()
        user.save()
        UserProfile.objects.create(
            user=user,
            google_sub=f"sub-{uuid.uuid4().hex}",
            storage_quota_bytes=quota_bytes,
        )
        return user

    return _factory


@pytest.fixture
def user_a(make_user):
    return make_user("alice@example.com", "Alice", "Smith")


@pytest.fixture
def user_b(make_user):
    return make_user("bob@example.com", "Bob", "Jones")


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def auth_client_a(user_a):
    client = APIClient()
    token = str(RefreshToken.for_user(user_a).access_token)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


@pytest.fixture
def auth_client_b(user_b):
    client = APIClient()
    token = str(RefreshToken.for_user(user_b).access_token)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


@pytest.fixture
def mock_storage(monkeypatch):
    objects: dict[str, bytes] = {}
    mock = MagicMock()

    def upload_fileobj(file_obj, s3_key, content_type):
        file_obj.seek(0)
        objects[s3_key] = file_obj.read()

    def object_exists(s3_key):
        return s3_key in objects

    def generate_presigned_get_url(s3_key, filename, content_type, disposition="attachment", expires_in=120):
        return f"https://s3.mock.local/{s3_key}?disposition={disposition}&expires={expires_in}"

    def delete_object(s3_key):
        objects.pop(s3_key, None)

    def delete_objects(s3_keys):
        for key in s3_keys:
            objects.pop(key, None)

    def read_text_object(s3_key, max_bytes):
        return objects[s3_key][:max_bytes].decode("utf-8", errors="replace")

    mock.objects = objects
    mock.upload_fileobj.side_effect = upload_fileobj
    mock.object_exists.side_effect = object_exists
    mock.generate_presigned_get_url.side_effect = generate_presigned_get_url
    mock.delete_object.side_effect = delete_object
    mock.delete_objects.side_effect = delete_objects
    mock.read_text_object.side_effect = read_text_object

    monkeypatch.setattr("files.views.get_storage_service", lambda: mock)
    monkeypatch.setattr("folders.views.get_storage_service", lambda: mock)
    return mock
