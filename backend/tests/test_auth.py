from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from rest_framework import status

from accounts.models import UserProfile

User = get_user_model()


@pytest.mark.django_db
class TestGoogleAuthAndAccounts:
    def test_health_check_public(self, api_client):
        resp = api_client.get("/api/health/")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.json()["status"] == "healthy"

    def test_google_login_creates_user_and_sets_cookie(self, api_client):
        payload = {
            "iss": "https://accounts.google.com",
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "sub": "google-sub-12345",
            "email": "NewUser@Example.com",
            "email_verified": True,
            "given_name": "New",
            "family_name": "User",
            "picture": "https://lh3.googleusercontent.com/a/avatar",
        }
        with patch("accounts.services.google_id_token.verify_oauth2_token", return_value=payload):
            resp = api_client.post("/api/auth/google/", {"credential": "valid-id-token"}, format="json")

        assert resp.status_code == status.HTTP_200_OK
        data = resp.json()
        assert "access" in data
        assert "refresh" in data
        assert data["user"]["email"] == "newuser@example.com"
        assert "filevault_refresh" in resp.cookies

        user = User.objects.get(email="newuser@example.com")
        assert not user.has_usable_password()
        assert UserProfile.objects.get(user=user).google_sub == "google-sub-12345"

    def test_google_login_rejects_unverified_email(self, api_client):
        payload = {
            "iss": "https://accounts.google.com",
            "sub": "google-sub-999",
            "email": "unverified@example.com",
            "email_verified": False,
        }
        with patch("accounts.services.google_id_token.verify_oauth2_token", return_value=payload):
            resp = api_client.post("/api/auth/google/", {"credential": "token"}, format="json")

        assert resp.status_code == status.HTTP_401_UNAUTHORIZED
        assert not User.objects.filter(email="unverified@example.com").exists()

    def test_google_login_rejects_invalid_issuer(self, api_client):
        payload = {
            "iss": "https://evil-issuer.example.com",
            "sub": "google-sub-999",
            "email": "user@example.com",
            "email_verified": True,
        }
        with patch("accounts.services.google_id_token.verify_oauth2_token", return_value=payload):
            resp = api_client.post("/api/auth/google/", {"credential": "token"}, format="json")

        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_google_login_rejects_verification_exception(self, api_client):
        with patch(
            "accounts.services.google_id_token.verify_oauth2_token",
            side_effect=ValueError("Token expired"),
        ):
            resp = api_client.post("/api/auth/google/", {"credential": "expired"}, format="json")

        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_token_refresh_rotation_and_logout(self, api_client, user_a):
        payload = {
            "iss": "https://accounts.google.com",
            "sub": user_a.profile.google_sub,
            "email": user_a.email,
            "email_verified": True,
        }
        with patch("accounts.services.google_id_token.verify_oauth2_token", return_value=payload):
            login_resp = api_client.post("/api/auth/google/", {"credential": "ok"}, format="json")

        old_refresh = login_resp.json()["refresh"]

        refresh_resp = api_client.post("/api/auth/refresh/", {"refresh": old_refresh}, format="json")
        assert refresh_resp.status_code == status.HTTP_200_OK
        new_refresh = refresh_resp.json()["refresh"]
        assert new_refresh != old_refresh

        # Reusing old refresh token fails because it was blacklisted on rotation
        reuse_resp = api_client.post("/api/auth/refresh/", {"refresh": old_refresh}, format="json")
        assert reuse_resp.status_code == status.HTTP_401_UNAUTHORIZED

        # Logout blacklists the active refresh token
        logout_resp = api_client.post("/api/auth/logout/", {"refresh": new_refresh}, format="json")
        assert logout_resp.status_code == status.HTTP_200_OK
        post_logout_refresh = api_client.post("/api/auth/refresh/", {"refresh": new_refresh}, format="json")
        assert post_logout_refresh.status_code == status.HTTP_401_UNAUTHORIZED

    def test_account_me_get_and_patch(self, auth_client_a, api_client):
        unauth = api_client.get("/api/accounts/me/")
        assert unauth.status_code == status.HTTP_401_UNAUTHORIZED

        me = auth_client_a.get("/api/accounts/me/")
        assert me.status_code == status.HTTP_200_OK
        assert me.json()["email"] == "alice@example.com"

        updated = auth_client_a.patch(
            "/api/accounts/me/",
            {"first_name": "Alicia", "email": "hacked@example.com"},
            format="json",
        )
        assert updated.status_code == status.HTTP_200_OK
        assert updated.json()["first_name"] == "Alicia"
        # Email is read-only and must not change
        assert updated.json()["email"] == "alice@example.com"
