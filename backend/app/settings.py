import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import HTTPException


load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def supabase_settings() -> tuple[str, str]:
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not service_key:
        raise HTTPException(
            status_code=503,
            detail="The backend database connection is not configured.",
        )
    return url, service_key
