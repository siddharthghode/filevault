from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework import status

from files.models import FileItem


def make_png_bytes() -> bytes:
    buf = BytesIO()
    img = Image.new("RGB", (16, 16), color=(79, 70, 229))
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.mark.django_db
class TestFilesAndStorage:
    def test_upload_list_download_preview_delete_flow(self, auth_client_a, user_a, mock_storage):
        png = SimpleUploadedFile("diagram.png", make_png_bytes(), content_type="image/png")
        upload_resp = auth_client_a.post("/api/files/upload/", {"file": png}, format="multipart")
        assert upload_resp.status_code == status.HTTP_201_CREATED
        file_data = upload_resp.json()
        file_id = file_data["id"]

        assert file_data["name"] == "diagram.png"
        assert file_data["category"] == "image"
        assert file_data["is_previewable"] is True
        # Internal S3 key must never be exposed in API response
        assert "s3_key" not in file_data

        item = FileItem.objects.get(id=file_id)
        assert item.s3_key.startswith(f"users/{user_a.id}/{file_id}/")

        # Presigned download & preview
        dl = auth_client_a.get(f"/api/files/{file_id}/download/")
        assert dl.status_code == status.HTTP_200_OK
        assert "disposition=attachment" in dl.json()["url"]

        pv = auth_client_a.get(f"/api/files/{file_id}/preview/")
        assert pv.status_code == status.HTTP_200_OK
        assert "disposition=inline" in pv.json()["url"]

        # Summary reflects file
        summary = auth_client_a.get("/api/storage/summary/")
        assert summary.status_code == status.HTTP_200_OK
        assert summary.json()["total_files"] == 1
        assert summary.json()["storage_used_bytes"] == item.size_bytes

        # Delete cleans DB, S3, and quota
        del_resp = auth_client_a.delete(f"/api/files/{file_id}/")
        assert del_resp.status_code == status.HTTP_204_NO_CONTENT
        assert not FileItem.objects.filter(id=file_id).exists()
        assert len(mock_storage.objects) == 0
        user_a.profile.refresh_from_db()
        assert user_a.profile.storage_used_bytes == 0

    def test_text_content_preview_and_search_filter(self, auth_client_a, mock_storage):
        txt = SimpleUploadedFile("readme.md", b"# Hello FileVault", content_type="text/markdown")
        resp = auth_client_a.post("/api/files/upload/", {"file": txt}, format="multipart")
        assert resp.status_code == status.HTTP_201_CREATED
        file_id = resp.json()["id"]

        content_resp = auth_client_a.get(f"/api/files/{file_id}/content/")
        assert content_resp.status_code == status.HTTP_200_OK
        assert content_resp.content.decode("utf-8") == "# Hello FileVault"

        search_resp = auth_client_a.get("/api/files/?search=readme&category=code")
        assert search_resp.status_code == status.HTTP_200_OK
        assert search_resp.json()["count"] == 1

    def test_security_rejects_traversal_forbidden_ext_and_corrupt_image(self, auth_client_a, mock_storage):
        from rest_framework.exceptions import ValidationError as DRFValidationError

        from files.validators import sanitize_filename

        with pytest.raises(DRFValidationError):
            sanitize_filename("../../etc/passwd.txt")

        valid = SimpleUploadedFile("note.txt", b"ok", content_type="text/plain")
        file_id = auth_client_a.post("/api/files/upload/", {"file": valid}, format="multipart").json()["id"]
        rename_traversal = auth_client_a.patch(
            f"/api/files/{file_id}/", {"name": "../../etc/passwd.txt"}, format="json"
        )
        assert rename_traversal.status_code == 400
        auth_client_a.delete(f"/api/files/{file_id}/")

        exe = SimpleUploadedFile("malware.exe", b"MZ...", content_type="application/octet-stream")
        assert auth_client_a.post("/api/files/upload/", {"file": exe}, format="multipart").status_code == 400

        empty = SimpleUploadedFile("empty.txt", b"", content_type="text/plain")
        assert auth_client_a.post("/api/files/upload/", {"file": empty}, format="multipart").status_code == 400

        spoofed_png = SimpleUploadedFile("fake.png", b"not-a-real-png", content_type="image/png")
        assert auth_client_a.post("/api/files/upload/", {"file": spoofed_png}, format="multipart").status_code == 400
        assert len(mock_storage.objects) == 0

    def test_quota_exceeded_blocked(self, auth_client_a, user_a, mock_storage):
        user_a.profile.storage_quota_bytes = 10
        user_a.profile.save(update_fields=["storage_quota_bytes"])

        big = SimpleUploadedFile("data.txt", b"0123456789abcdef", content_type="text/plain")
        resp = auth_client_a.post("/api/files/upload/", {"file": big}, format="multipart")
        assert resp.status_code == status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
        assert len(mock_storage.objects) == 0

    def test_s3_rollback_on_db_failure(self, auth_client_a, mock_storage, monkeypatch):
        txt = SimpleUploadedFile("atomic.txt", b"rollback test", content_type="text/plain")

        def fail_create(*args, **kwargs):
            raise RuntimeError("Simulated DB failure")

        monkeypatch.setattr("files.views.FileItem.objects.create", fail_create)
        resp = auth_client_a.post("/api/files/upload/", {"file": txt}, format="multipart")
        assert resp.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
        assert resp.json()["error"]["code"] == "internal_server_error"

        # Compensating delete must have removed the uploaded S3 object
        assert len(mock_storage.objects) == 0

    def test_file_tenant_isolation(self, auth_client_a, auth_client_b, mock_storage):
        txt = SimpleUploadedFile("secret.txt", b"alice secret", content_type="text/plain")
        file_id = auth_client_a.post("/api/files/upload/", {"file": txt}, format="multipart").json()["id"]

        assert auth_client_b.get(f"/api/files/{file_id}/").status_code == status.HTTP_404_NOT_FOUND
        assert auth_client_b.get(f"/api/files/{file_id}/download/").status_code == status.HTTP_404_NOT_FOUND
        assert auth_client_b.get(f"/api/files/{file_id}/preview/").status_code == status.HTTP_404_NOT_FOUND
        assert auth_client_b.get(f"/api/files/{file_id}/content/").status_code == status.HTTP_404_NOT_FOUND
        assert auth_client_b.delete(f"/api/files/{file_id}/").status_code == status.HTTP_404_NOT_FOUND
