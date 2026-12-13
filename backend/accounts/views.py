import logging

from django.conf import settings
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from common.exceptions import UnauthorizedError

from .models import UserProfile
from .serializers import (
    AccountUpdateSerializer,
    GoogleAuthSerializer,
    LogoutSerializer,
    TokenRefreshRequestSerializer,
    UserAccountSerializer,
)
from .services import get_or_create_google_user, verify_google_id_token

logger = logging.getLogger(__name__)


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    max_age = settings.JWT_REFRESH_TOKEN_DAYS * 24 * 60 * 60
    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=max_age,
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
        path="/api/auth/",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        path="/api/auth/",
        samesite=settings.REFRESH_COOKIE_SAMESITE,
    )


class GoogleLoginView(APIView):
    """Verify Google OIDC credential and issue SimpleJWT access & refresh tokens."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(request=GoogleAuthSerializer, responses={200: UserAccountSerializer})
    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        identity = verify_google_id_token(serializer.validated_data["credential"])
        user = get_or_create_google_user(identity)
        if not user.is_active:
            raise UnauthorizedError("This account has been deactivated.")

        refresh = RefreshToken.for_user(user)
        user_data = UserAccountSerializer(user).data

        response = Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": user_data,
            },
            status=status.HTTP_200_OK,
        )
        _set_refresh_cookie(response, str(refresh))
        logger.info("Authenticated user %s via Google OIDC", user.id)
        return response


class CookieTokenRefreshView(APIView):
    """Rotate refresh token from httpOnly cookie or request body and issue new access token."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(
        request=TokenRefreshRequestSerializer,
        responses={200: OpenApiTypes.OBJECT},
    )
    def post(self, request):
        serializer = TokenRefreshRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        raw_refresh = serializer.validated_data.get("refresh") or request.COOKIES.get(
            settings.REFRESH_COOKIE_NAME
        )

        if not raw_refresh:
            raise UnauthorizedError("Refresh token was not provided.")

        try:
            old_refresh = RefreshToken(raw_refresh)
            access_token = str(old_refresh.access_token)

            user_id = old_refresh.get(settings.SIMPLE_JWT["USER_ID_CLAIM"])
            from .models import User

            user = User.objects.select_related("profile").filter(id=user_id, is_active=True).first()
            if not user:
                raise UnauthorizedError("User account not found or inactive.")

            new_refresh_str = str(old_refresh)
            if settings.SIMPLE_JWT.get("ROTATE_REFRESH_TOKENS"):
                if settings.SIMPLE_JWT.get("BLACKLIST_AFTER_ROTATION"):
                    try:
                        old_refresh.blacklist()
                    except AttributeError:
                        pass
                new_refresh = RefreshToken.for_user(user)
                access_token = str(new_refresh.access_token)
                new_refresh_str = str(new_refresh)

            response = Response(
                {
                    "access": access_token,
                    "refresh": new_refresh_str,
                    "user": UserAccountSerializer(user).data,
                },
                status=status.HTTP_200_OK,
            )
            _set_refresh_cookie(response, new_refresh_str)
            return response
        except TokenError as exc:
            response = Response(
                {
                    "error": {
                        "code": "invalid_refresh_token",
                        "message": "Refresh token is invalid or expired.",
                        "details": None,
                    }
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )
            _clear_refresh_cookie(response)
            return response


class LogoutView(APIView):
    """Blacklist refresh token and clear refresh cookie."""

    permission_classes = [permissions.AllowAny]

    @extend_schema(request=LogoutSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        raw_refresh = request.data.get("refresh") or request.COOKIES.get(
            settings.REFRESH_COOKIE_NAME
        )
        if raw_refresh:
            try:
                token = RefreshToken(raw_refresh)
                token.blacklist()
            except TokenError:
                pass

        response = Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)
        _clear_refresh_cookie(response)
        return response


class AccountMeView(APIView):
    """Retrieve or update the authenticated user's profile."""

    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(responses={200: UserAccountSerializer})
    def get(self, request):
        UserProfile.objects.get_or_create(
            user=request.user,
            defaults={"storage_quota_bytes": settings.DEFAULT_USER_STORAGE_QUOTA_BYTES},
        )
        return Response(UserAccountSerializer(request.user).data, status=status.HTTP_200_OK)

    @extend_schema(request=AccountUpdateSerializer, responses={200: UserAccountSerializer})
    def patch(self, request):
        serializer = AccountUpdateSerializer(instance=request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserAccountSerializer(request.user).data, status=status.HTTP_200_OK)
