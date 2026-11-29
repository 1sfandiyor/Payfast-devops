"""Test Django settings for local pytest and GitHub Actions CI."""

import os

from .base import *  # noqa: F403

DEBUG = False
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "test-only-secret-key-not-for-production")

# In CI or Docker test runs, set USE_POSTGRES_TEST=True to test against PostgreSQL.
if os.getenv("USE_POSTGRES_TEST", "False").strip().lower() in {"1", "true", "yes", "on"}:
    DATABASES = {"default": build_postgres_db()}  # noqa: F405
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]

MIDDLEWARE = [m for m in MIDDLEWARE if m != "whitenoise.middleware.WhiteNoiseMiddleware"]  # noqa: F405
STORAGES = {
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
    },
}
