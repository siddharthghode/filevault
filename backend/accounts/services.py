import logging
import uuid
from dataclasses import dataclass

from django.conf import settings
from django.db import transaction
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from common.exceptions import UnauthorizedError

from .models import User, UserProfile

logger = logging.getLogger(__name__)

VALID_GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


@dataclass(frozen=True)
class VerifiedGoogleIdentity:
    sub: str
    email: str
    first_name: str
    last_name: str
    avatar_url: str


def verify_google_id_token(credential: str) -> VerifiedGoogleIdentity:
    """Verify a Google OIDC ID token signature, audience, issuer, and expiry."""
    client_id = settings.GOOGLE_OAUTH_CLIENT_ID
    if not client_id:
        logger.error("GOOGLE_OAUTH_CLIENT_ID is not configured.")
        raise UnauthorizedError("Google authentication is not configured on the server.")

    try:
        payload = google_id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            client_id,
        )
    except Exception as exc:
        logger.warning("Google ID token verification failed: %s", exc)
        raise UnauthorizedError("Invalid or expired Google credential.") from exc

    issuer = payload.get("iss")
    if issuer not in VALID_GOOGLE_ISSUERS:
        logger.warning("Unexpected Google token issuer: %s", issuer)
        raise UnauthorizedError("Invalid Google token issuer.")

    if not payload.get("email_verified"):
        raise UnauthorizedError("Google account email must be verified.")

    sub = payload.get("sub")
    email = (payload.get("email") or "").strip().lower()
    if not sub or not email:
        raise UnauthorizedError("Google token is missing required identity claims.")

    return VerifiedGoogleIdentity(
        sub=sub,
        email=email,
        first_name=(payload.get("given_name") or "")[:150],
        last_name=(payload.get("family_name") or "")[:150],
        avatar_url=(payload.get("picture") or "")[:500],
    )


@transaction.atomic
def get_or_create_google_user(identity: VerifiedGoogleIdentity) -> User:
    """Resolve an existing user by Google sub/verified email or create a new user & profile."""
    profile = (
        UserProfile.objects.select_related("user")
        .filter(google_sub=identity.sub)
        .first()
    )
    if profile:
        user = profile.user
        updated_user_fields = []
        if user.email != identity.email:
            user.email = identity.email
            updated_user_fields.append("email")
        if updated_user_fields:
            user.save(update_fields=updated_user_fields)

        if identity.avatar_url and profile.avatar_url != identity.avatar_url:
            profile.avatar_url = identity.avatar_url
            profile.save(update_fields=["avatar_url", "updated_at"])
        return user

    user = User.objects.filter(email__iexact=identity.email).first()
    if user is None:
        user = User(
            username=f"gv_{uuid.uuid4().hex[:16]}",
            email=identity.email,
            first_name=identity.first_name,
            last_name=identity.last_name,
        )
        user.set_unusable_password()
        user.save()

    profile, created = UserProfile.objects.get_or_create(
        user=user,
        defaults={
            "google_sub": identity.sub,
            "avatar_url": identity.avatar_url,
            "storage_quota_bytes": settings.DEFAULT_USER_STORAGE_QUOTA_BYTES,
        },
    )
    if not created:
        profile.google_sub = identity.sub
        if identity.avatar_url:
            profile.avatar_url = identity.avatar_url
        profile.save(update_fields=["google_sub", "avatar_url", "updated_at"])

    return user
