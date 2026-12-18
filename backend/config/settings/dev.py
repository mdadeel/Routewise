"""Development settings."""
from .base import *  # noqa: F403

DEBUG = True
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "local-development-only-change-me")  # noqa: F405
ALLOWED_HOSTS = ["*"]
CORS_ALLOW_ALL_ORIGINS = True
