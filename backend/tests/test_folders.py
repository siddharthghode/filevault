import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status

from files.models import FileItem
from folders.models import Folder


@pytest.mark.django_db
class TestFolders:
    def test_create_nested_folders_and_breadcrumbs(self, auth_client_a):
        root_resp = auth_client_a.post("/api/folders/", {"name": "Work"}, format="json")
        assert root_resp.status_code == status.HTTP_201_CREATED
        root_id = root_resp.json()["id"]

        child_resp = auth_client_a.post(
            "/api/folders/",
            {"name": "2026 Reports", "parent": root_id},
            format="json",
        )
        assert child_resp.status_code == status.HTTP_201_CREATED
        crumbs = child_resp.json()["breadcrumbs"]
        assert [c["name"] for c in crumbs] == ["Work", "2026 Reports"]

    def test_duplicate_folder_name_in_same_parent_rejected(self, auth_client_a):
        auth_client_a.post("/api/folders/", {"name": "Photos"}, format="json")
        dup = auth_client_a.post("/api/folders/", {"name": "photos"}, format="json")
        assert dup.status_code == status.HTTP_400_BAD_REQUEST

    def test_prevent_folder_cycle(self, auth_client_a):
        parent = auth_client_a.post("/api/folders/", {"name": "Parent"}, format="json").json()
        child = auth_client_a.post(
            "/api/folders/", {"name": "Child", "parent": parent["id"]}, format="json"
        ).json()

        move_self = auth_client_a.patch(
            f"/api/folders/{parent['id']}/",
            {"parent": parent["id"]},
            format="json",
        )
        assert move_self.status_code == status.HTTP_400_BAD_REQUEST

        move_descendant = auth_client_a.patch(
            f"/api/folders/{parent['id']}/",
            {"parent": child["id"]},
            format="json",
        )
        assert move_descendant.status_code == status.HTTP_400_BAD_REQUEST

    def test_folder_tenant_isolation(self, auth_client_a, auth_client_b):
        folder_a = auth_client_a.post("/api/folders/", {"name": "Private"}, format="json").json()

        assert auth_client_b.get(f"/api/folders/{folder_a['id']}/").status_code == status.HTTP_404_NOT_FOUND
        assert (
            auth_client_b.patch(
                f"/api/folders/{folder_a['id']}/", {"name": "Hacked"}, format="json"
            ).status_code
            == status.HTTP_404_NOT_FOUND
        )
        assert auth_client_b.delete(f"/api/folders/{folder_a['id']}/").status_code == status.HTTP_404_NOT_FOUND
        assert (
            auth_client_b.post(
                "/api/folders/", {"name": "Child", "parent": folder_a["id"]}, format="json"
            ).status_code
            == status.HTTP_400_BAD_REQUEST
        )

    def test_recursive_folder_delete_cleans_s3_and_quota(self, auth_client_a, user_a, mock_storage):
        folder = auth_client_a.post("/api/folders/", {"name": "Project"}, format="json").json()
        sub = auth_client_a.post(
            "/api/folders/", {"name": "Assets", "parent": folder["id"]}, format="json"
        ).json()

        upload = SimpleUploadedFile("notes.txt", b"hello cloud storage", content_type="text/plain")
        upload_resp = auth_client_a.post(
            "/api/files/upload/",
            {"file": upload, "folder": sub["id"]},
            format="multipart",
        )
        assert upload_resp.status_code == status.HTTP_201_CREATED
        assert len(mock_storage.objects) == 1

        # Non-recursive delete must be rejected
        non_rec = auth_client_a.delete(f"/api/folders/{folder['id']}/")
        assert non_rec.status_code == status.HTTP_400_BAD_REQUEST

        # Recursive delete cleans S3, DB, and updates quota
        rec = auth_client_a.delete(f"/api/folders/{folder['id']}/?recursive=true")
        assert rec.status_code == status.HTTP_204_NO_CONTENT
        assert Folder.objects.filter(owner=user_a).count() == 0
        assert FileItem.objects.filter(owner=user_a).count() == 0
        assert len(mock_storage.objects) == 0

        user_a.profile.refresh_from_db()
        assert user_a.profile.storage_used_bytes == 0
