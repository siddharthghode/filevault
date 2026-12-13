import os
from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403

DEBUG = False

if not os.environ.get("DJANGO_SECRET_KEY") or os.environ.get("DJANGO_SECRET_KEY", "").startswith("unsafe-"):
    raise ImproperlyConfigured("A strong DJANGO_SECRET_KEY must be set in production.")

if not os.environ.get("GOOGLE_OAUTH_CLIENT_ID"):
    raise ImproperlyConfigured("GOOGLE_OAUTH_CLIENT_ID must be set in production.")

# In production on EC2 behind Nginx, enforce proxy SSL headers if HTTPS is terminated upstream
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True

# Allow configuring HTTPS-only cookies once TLS is attached to a domain
REFRESH_COOKIE_SECURE = env_bool("COOKIE_SECURE", False)  # noqa: F405
SESSION_COOKIE_SECURE = REFRESH_COOKIE_SECURE
CSRF_COOKIE_SECURE = REFRESH_COOKIE_SECURE
SESSION_COOKIE_HTTPONLY = True
CSRF_COOKIE_HTTPONLY = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "SAMEORIGIN"

# Production S3 uses EC2 IAM role via boto3 default credential chain
AWS_S3_ENDPOINT_URL = None
AWS_S3_PUBLIC_ENDPOINT_URL = None
AWS_ACCESS_KEY_ID = None
AWS_SECRET_ACCESS_KEY = None
AWS_S3_USE_SSL = True

DATABASES["default"]["OPTIONS"] = {  # noqa: F405
    "sslmode": os.environ.get("POSTGRES_SSLMODE", "require"),
}
