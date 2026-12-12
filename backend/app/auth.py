import logging
from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .database import supabase_request
from .settings import supabase_settings


logger = logging.getLogger(__name__)
bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    role: str
    full_name: str


async def authenticate_access_token(access_token: str) -> AuthenticatedUser:
    base_url, service_key = supabase_settings()
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                f"{base_url}/auth/v1/user",
                headers={
                    "apikey": service_key,
                    "Authorization": f"Bearer {access_token}",
                },
            )
    except httpx.RequestError as error:
        logger.error("Supabase token verification failed (%s).", type(error).__name__)
        raise HTTPException(status_code=502, detail="Authentication is temporarily unavailable.") from error

    if not response.is_success:
        raise HTTPException(status_code=401, detail="The access token is invalid or expired.")

    try:
        auth_user = response.json()
        user_id = UUID(auth_user["id"])
    except (ValueError, KeyError, TypeError):
        logger.error("Supabase returned an invalid authenticated-user response.")
        raise HTTPException(status_code=401, detail="The access token could not be verified.")

    profiles = await supabase_request(
        "GET",
        "profiles",
        params={
            "id": f"eq.{user_id}",
            "select": "id,role,full_name,is_active",
            "limit": "1",
        },
    )
    if not profiles:
        raise HTTPException(status_code=403, detail="This account has no Digital LEAP profile.")

    profile = profiles[0]
    if profile.get("is_active") is not True:
        raise HTTPException(status_code=403, detail="This Digital LEAP account is inactive.")

    return AuthenticatedUser(
        id=user_id,
        role=profile["role"],
        full_name=profile.get("full_name") or "Digital LEAP user",
    )


async def require_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
) -> AuthenticatedUser:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="A valid bearer token is required.")
    return await authenticate_access_token(credentials.credentials)


def require_roles(*allowed_roles: str):
    async def dependency(
        user: Annotated[AuthenticatedUser, Depends(require_user)],
    ) -> AuthenticatedUser:
        if user.role not in allowed_roles:
            raise HTTPException(status_code=403, detail="Your account is not permitted to access this resource.")
        return user

    return dependency
