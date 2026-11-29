"""Local development Django settings."""

import os

from .base import *  # noqa: F403

DEBUG = True

if not SECRET_KEY:  # noqa: F405
    SECRET_KEY = "django-insecure-local-dev-only-change-before-production"

# Allow falling back to SQLite locally when PostgreSQL is not running
if os.getenv("USE_SQLITE", "True").strip().lower() in {"1", "true", "yes", "on"}:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",  # noqa: F405
        }
    }
