import os
import unittest
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from fastapi import HTTPException

from app.location_student import active_placement
from app.main import READY_ENVIRONMENT_VARIABLES, readiness


class ReadinessTests(unittest.IsolatedAsyncioTestCase):
    async def test_reports_missing_configuration_names_without_values(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(HTTPException) as raised:
                await readiness()

        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(raised.exception.detail["missing"], list(READY_ENVIRONMENT_VARIABLES))
        self.assertNotIn("SUPABASE_SERVICE_ROLE_KEY", str(raised.exception.detail.get("message", "")))

    async def test_checks_database_after_configuration_is_present(self) -> None:
        environment = {name: "configured-test-value" for name in READY_ENVIRONMENT_VARIABLES}
        database_request = AsyncMock(return_value=[])
        with (
            patch.dict(os.environ, environment, clear=True),
            patch("app.main.supabase_request", database_request),
        ):
            result = await readiness()

        self.assertEqual(result, {
            "status": "ready",
            "database": "connected",
            "configuration": "complete",
        })
        database_request.assert_awaited_once_with(
            "GET",
            "profiles",
            params={"select": "id", "limit": "1"},
        )

    async def test_reports_database_failure_as_service_unavailable(self) -> None:
        environment = {name: "configured-test-value" for name in READY_ENVIRONMENT_VARIABLES}
        database_request = AsyncMock(side_effect=HTTPException(status_code=502, detail="database error"))
        with (
            patch.dict(os.environ, environment, clear=True),
            patch("app.main.supabase_request", database_request),
        ):
            with self.assertRaises(HTTPException) as raised:
                await readiness()

        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(raised.exception.detail, "The database connection is unavailable.")


class ActivePlacementTests(unittest.IsolatedAsyncioTestCase):
    async def test_selects_most_recent_approved_placement_covering_today(self) -> None:
        placements = [
            {"id": "newest-draft", "status": "draft", "created_at": "2026-12-14T10:00:00Z"},
            {"id": "approved", "status": "approved", "created_at": "2026-12-13T10:00:00Z"},
            {"id": "older-active", "status": "active", "created_at": "2026-12-12T10:00:00Z"},
        ]
        with patch("app.location_student.supabase_request", AsyncMock(return_value=placements)) as request:
            placement = await active_placement(str(uuid4()))

        self.assertEqual(placement["id"], "approved")
        self.assertEqual(request.await_args.kwargs["params"]["order"], "created_at.desc")

    async def test_reports_not_yet_approved_when_a_dated_placement_exists(self) -> None:
        placement = {"id": "draft", "status": "draft", "created_at": "2026-12-14T10:00:00Z"}
        with patch("app.location_student.supabase_request", AsyncMock(return_value=[placement])):
            with self.assertRaises(HTTPException) as raised:
                await active_placement(str(uuid4()))

        self.assertEqual(raised.exception.status_code, 409)
        self.assertEqual(raised.exception.detail, "Placement not yet approved.")

    async def test_reports_missing_current_placement(self) -> None:
        with patch("app.location_student.supabase_request", AsyncMock(return_value=[])):
            with self.assertRaises(HTTPException) as raised:
                await active_placement(str(uuid4()))

        self.assertEqual(raised.exception.status_code, 409)
        self.assertEqual(raised.exception.detail, "No active placement covers today's date.")
