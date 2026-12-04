import asyncio
import logging
from uuid import UUID

from fastapi import WebSocket
from starlette.websockets import WebSocketDisconnect

from .auth import AuthenticatedUser
from .database import supabase_request


logger = logging.getLogger(__name__)


class TrackingConnections:
    def __init__(self) -> None:
        self._coordinators: dict[UUID, set[WebSocket]] = {}
        self._administrators: set[WebSocket] = set()

    def connect(self, websocket: WebSocket, user: AuthenticatedUser) -> None:
        if user.role == "admin":
            self._administrators.add(websocket)
        else:
            self._coordinators.setdefault(user.id, set()).add(websocket)

    def disconnect(self, websocket: WebSocket, user: AuthenticatedUser) -> None:
        if user.role == "admin":
            self._administrators.discard(websocket)
        else:
            sockets = self._coordinators.get(user.id)
            if sockets:
                sockets.discard(websocket)
                if not sockets:
                    self._coordinators.pop(user.id, None)

    async def broadcast_to_student(self, student_id: UUID, payload: dict) -> None:
        assignments = await supabase_request(
            "GET",
            "coordinator_assignments",
            params={
                "student_id": f"eq.{student_id}",
                "select": "coordinator_id",
            },
        )
        recipients = set(self._administrators)
        for assignment in assignments or []:
            coordinator_id = UUID(assignment["coordinator_id"])
            recipients.update(self._coordinators.get(coordinator_id, set()))

        if not recipients:
            return

        results = await asyncio.gather(
            *(self._send(websocket, payload) for websocket in recipients),
            return_exceptions=True,
        )
        for websocket, result in zip(recipients, results):
            if result:
                self._remove_socket(websocket)

    async def _send(self, websocket: WebSocket, payload: dict) -> bool:
        try:
            await websocket.send_json(payload)
        except (WebSocketDisconnect, RuntimeError) as error:
            logger.info("Removing disconnected tracking client (%s).", type(error).__name__)
            return True
        return False

    def _remove_socket(self, websocket: WebSocket) -> None:
        self._administrators.discard(websocket)
        for coordinator_id, sockets in list(self._coordinators.items()):
            sockets.discard(websocket)
            if not sockets:
                self._coordinators.pop(coordinator_id, None)


tracking_connections = TrackingConnections()
