import unittest
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from fastapi import HTTPException

from app.auth import AuthenticatedUser, authenticate_access_token
from app.main import tracking_websocket


class AuthResponse:
    is_success = True

    def json(self) -> dict[str, str]:
        return {"id": str(USER_ID)}


class AuthClient:
    def __init__(self, *, timeout: float) -> None:
        del timeout

    async def __aenter__(self) -> "AuthClient":
        return self

    async def __aexit__(
        self,
        exc_type: object,
        exc_value: object,
        traceback: object,
    ) -> None:
        del exc_type, exc_value, traceback
        return None

    async def get(self, url: str, *, headers: dict[str, str]) -> AuthResponse:
        del url, headers
        return AuthResponse()


USER_ID = uuid4()


class AuthenticateAccessTokenTests(unittest.IsolatedAsyncioTestCase):
    async def test_rejects_inactive_profile(self) -> None:
        profile_request = AsyncMock(return_value=[{
            "id": str(USER_ID),
            "role": "admin",
            "full_name": "Inactive Admin",
            "is_active": False,
        }])
        with (
            patch("app.auth.supabase_settings", return_value=("https://example.supabase.co", "service-key")),
            patch("app.auth.httpx.AsyncClient", AuthClient),
            patch("app.auth.supabase_request", profile_request),
        ):
            with self.assertRaises(HTTPException) as raised:
                await authenticate_access_token("test-access-token")

        self.assertEqual(raised.exception.status_code, 403)
        profile_request.assert_awaited_once()
        self.assertIn("is_active", profile_request.await_args.kwargs["params"]["select"])

    async def test_accepts_active_profile(self) -> None:
        profile_request = AsyncMock(return_value=[{
            "id": str(USER_ID),
            "role": "admin",
            "full_name": "Active Admin",
            "is_active": True,
        }])
        with (
            patch("app.auth.supabase_settings", return_value=("https://example.supabase.co", "service-key")),
            patch("app.auth.httpx.AsyncClient", AuthClient),
            patch("app.auth.supabase_request", profile_request),
        ):
            user = await authenticate_access_token("test-access-token")

        self.assertEqual(
            user,
            AuthenticatedUser(id=USER_ID, role="admin", full_name="Active Admin"),
        )

    async def test_tracking_websocket_closes_when_profile_is_deactivated(self) -> None:
        user = AuthenticatedUser(id=USER_ID, role="coordinator", full_name="Coordinator")

        class FakeWebSocket:
            def __init__(self) -> None:
                self.headers = {
                    "origin": "https://digital-leap-one.vercel.app",
                    "sec-websocket-protocol": "bearer,test-access-token",
                }
                self.close_codes: list[int] = []

            async def accept(self, *, subprotocol: str) -> None:
                del subprotocol

            async def receive_text(self) -> str:
                raise TimeoutError

            async def close(self, *, code: int) -> None:
                self.close_codes.append(code)

        websocket = FakeWebSocket()
        authenticate = AsyncMock(side_effect=[
            user,
            HTTPException(status_code=403, detail="This Digital LEAP account is inactive."),
        ])
        with (
            patch.dict("os.environ", {"FRONTEND_ORIGINS": "https://digital-leap-one.vercel.app"}),
            patch("app.main.authenticate_access_token", authenticate),
            patch("app.main.tracking_connections.connect"),
            patch("app.main.tracking_connections.disconnect"),
        ):
            await tracking_websocket(websocket)

        self.assertEqual(websocket.close_codes, [4403])
        self.assertEqual(authenticate.await_count, 2)
