import os
from .base import *  # noqa: F401, F403

DEBUG = False
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
REFRESH_COOKIE_SECURE = False

if os.environ.get("USE_SQLITE_FOR_TESTS", "0") == "1":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }
else:
    DATABASES["default"]["OPTIONS"] = {"sslmode": "disable"}  # noqa: F405

GOOGLE_OAUTH_CLIENT_ID = os.environ.get(
    "GOOGLE_OAUTH_CLIENT_ID",
    "test-google-client-id.apps.googleusercontent.com",
)
AWS_STORAGE_BUCKET_NAME = os.environ.get("AWS_STORAGE_BUCKET_NAME", "test-filevault-bucket")
AWS_S3_REGION_NAME = "ap-south-1"
