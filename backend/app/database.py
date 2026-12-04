import logging
from typing import Any

import httpx
from fastapi import HTTPException

from .settings import supabase_settings


logger = logging.getLogger(__name__)


async def supabase_request(
    method: str,
    resource: str,
    *,
    params: dict[str, str] | None = None,
    payload: dict[str, Any] | None = None,
    prefer: str | None = None,
) -> Any:
    base_url, service_key = supabase_settings()
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer

    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.request(
                method,
                f"{base_url}/rest/v1/{resource}",
                params=params,
                json=payload,
                headers=headers,
            )
    except httpx.RequestError as error:
        logger.error("Supabase database request failed (%s).", type(error).__name__)
        raise HTTPException(status_code=502, detail="The database is temporarily unavailable.") from error

    if not response.is_success:
        logger.error("Supabase database request failed with status %s.", response.status_code)
        raise HTTPException(status_code=502, detail="The database request could not be completed.")
    if not response.content:
        return None
    try:
        return response.json()
    except ValueError:
        logger.error("Supabase returned an invalid JSON response.")
        raise HTTPException(status_code=502, detail="The database returned an invalid response.")
