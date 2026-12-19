import asyncio
import logging
import os

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware

from .auth import authenticate_access_token
from .database import supabase_request
from .location_student import router as student_location_router
from .media import router as media_router
from .tracking import router as tracking_router
from .tracking_connections import tracking_connections


logger = logging.getLogger(__name__)
READY_ENVIRONMENT_VARIABLES = (
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "CLOUDINARY_CHECKIN_PHOTO_UPLOAD_PRESET",
    "CLOUDINARY_REPORT_ATTACHMENT_UPLOAD_PRESET",
    "CLOUDINARY_PROFILE_PICTURE_UPLOAD_PRESET",
)


def configured_origins() -> list[str]:
    origins = os.getenv(
        "FRONTEND_ORIGINS",
        "https://digital-leap-one.vercel.app",
    )
    return [origin.strip() for origin in origins.split(",") if origin.strip()]


app = FastAPI(
    title="Digital LEAP API",
    version="0.1.0",
    description="Backend API for the Digital LEAP internship management system.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=configured_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(student_location_router)
app.include_router(media_router)
app.include_router(tracking_router)


@app.get("/health", tags=["Operations"])
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "digital-leap-api"}


@app.get("/health/ready", tags=["Operations"])
async def readiness() -> dict[str, str]:
    missing = [name for name in READY_ENVIRONMENT_VARIABLES if not os.getenv(name, "").strip()]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"message": "Required service configuration is missing.", "missing": missing},
        )

    try:
        await supabase_request("GET", "profiles", params={"select": "id", "limit": "1"})
    except HTTPException as error:
        logger.error("Readiness check could not reach Supabase (status %s).", error.status_code)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The database connection is unavailable.",
        ) from error
    return {"status": "ready", "database": "connected", "configuration": "complete"}


@app.websocket("/ws/tracking")
async def tracking_websocket(websocket: WebSocket) -> None:
    if websocket.headers.get("origin") not in configured_origins():
        await websocket.close(code=4403)
        return

    offered_protocols = [
        item.strip()
        for item in websocket.headers.get("sec-websocket-protocol", "").split(",")
        if item.strip()
    ]
    if len(offered_protocols) != 2 or offered_protocols[0] != "bearer":
        await websocket.close(code=4401)
        return

    access_token = offered_protocols[1]
    try:
        user = await authenticate_access_token(access_token)
    except HTTPException as error:
        if error.status_code >= 500:
            await websocket.close(code=1011)
        else:
            await websocket.close(code=4403 if error.status_code == 403 else 4401)
        return

    if user.role not in {"admin", "coordinator"}:
        await websocket.close(code=4403)
        return

    await websocket.accept(subprotocol="bearer")
    tracking_connections.connect(websocket, user)
    try:
        while True:
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=30)
            except TimeoutError:
                try:
                    refreshed_user = await authenticate_access_token(access_token)
                except HTTPException as error:
                    if error.status_code >= 500:
                        await websocket.close(code=1011)
                    else:
                        await websocket.close(code=4403 if error.status_code == 403 else 4401)
                    return

                if refreshed_user.id != user.id or refreshed_user.role not in {"admin", "coordinator"}:
                    await websocket.close(code=4403)
                    return
    except WebSocketDisconnect:
        pass
    finally:
        tracking_connections.disconnect(websocket, user)
