from django.urls import path

from .views import AccountMeView, CookieTokenRefreshView, GoogleLoginView, LogoutView

urlpatterns = [
    path("auth/google/", GoogleLoginView.as_view(), name="auth-google"),
    path("auth/refresh/", CookieTokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("accounts/me/", AccountMeView.as_view(), name="accounts-me"),
]
