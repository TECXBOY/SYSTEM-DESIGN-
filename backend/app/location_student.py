import math
from datetime import date, datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field

from .auth import AuthenticatedUser, require_roles
from .database import supabase_request
from .geo import distance_metres
from .media import is_owned_cloudinary_asset
from .tracking_connections import tracking_connections


router = APIRouter(prefix="/location", tags=["Student location"])
StudentUser = Annotated[AuthenticatedUser, Depends(require_roles("student"))]


class ConsentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    consent_given: bool


class LocationPing(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_m: float = Field(gt=0)
    recorded_at: datetime


class WorkplaceCheckIn(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_m: float = Field(gt=0)
    photo_url: str | None = Field(default=None, max_length=2048)


def parse_timestamp(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


async def active_placement(student_id: str) -> dict:
    today = date.today().isoformat()
    placements = await supabase_request(
        "GET",
        "placements",
        params={
            "student_id": f"eq.{student_id}",
            "start_date": f"lte.{today}",
            "expected_end_date": f"gte.{today}",
            "select": "id,student_id,status,start_date,expected_end_date,created_at,gps_lat,gps_lng",
            "order": "created_at.desc",
        },
    )
    for placement in placements or []:
        if str(placement.get("status", "")).lower() in {"approved", "active"}:
            return placement
    if placements:
        raise HTTPException(status_code=409, detail="Placement not yet approved.")
    raise HTTPException(status_code=409, detail="No active placement covers today's date.")


@router.post("/consent", status_code=status.HTTP_204_NO_CONTENT)
async def set_location_consent(body: ConsentUpdate, user: StudentUser) -> None:
    await supabase_request(
        "POST",
        "location_consent",
        params={"on_conflict": "student_id"},
        payload={
            "student_id": str(user.id),
            "consent_given": body.consent_given,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
        prefer="resolution=merge-duplicates,return=minimal",
    )


@router.post("/ping", status_code=status.HTTP_201_CREATED)
async def submit_location_ping(body: LocationPing, user: StudentUser) -> dict[str, str]:
    if not math.isfinite(body.latitude) or not math.isfinite(body.longitude) or not math.isfinite(body.accuracy_m):
        raise HTTPException(status_code=422, detail="Coordinates and accuracy must be finite numbers.")
    if body.accuracy_m > 100:
        raise HTTPException(status_code=422, detail="Location accuracy must be 100 metres or better.")

    now = datetime.now(timezone.utc)
    recorded_at = body.recorded_at
    if recorded_at.tzinfo is None:
        raise HTTPException(status_code=422, detail="The location timestamp must include a timezone.")
    recorded_at = recorded_at.astimezone(timezone.utc)
    if recorded_at > now + timedelta(minutes=2) or recorded_at < now - timedelta(minutes=10):
        raise HTTPException(status_code=422, detail="The location timestamp is outside the accepted time window.")

    consent_rows = await supabase_request(
        "GET",
        "location_consent",
        params={
            "student_id": f"eq.{user.id}",
            "select": "consent_given",
            "limit": "1",
        },
    )
    if not consent_rows or consent_rows[0]["consent_given"] is not True:
        raise HTTPException(status_code=403, detail="Location sharing consent is required before sending a ping.")

    placement = await active_placement(str(user.id))
    recent_rows = await supabase_request(
        "GET",
        "location_pings",
        params={
            "student_id": f"eq.{user.id}",
            "select": "created_at",
            "order": "created_at.desc",
            "limit": "1",
        },
    )
    if recent_rows and datetime.now(timezone.utc) - parse_timestamp(recent_rows[0]["created_at"]) < timedelta(seconds=10):
        raise HTTPException(status_code=429, detail="Location updates are limited to one every 10 seconds.")

    created_at = datetime.now(timezone.utc)
    await supabase_request(
        "POST",
        "location_pings",
        payload={
            "student_id": str(user.id),
            "placement_id": placement["id"],
            "latitude": body.latitude,
            "longitude": body.longitude,
            "accuracy_m": body.accuracy_m,
            "recorded_at": recorded_at.isoformat(),
        },
        prefer="return=minimal",
    )
    await tracking_connections.broadcast_to_student(
        user.id,
        {
            "type": "location_ping",
            "student_id": str(user.id),
            "placement_id": placement["id"],
            "latitude": body.latitude,
            "longitude": body.longitude,
            "accuracy_m": body.accuracy_m,
            "recorded_at": recorded_at.isoformat(),
            "created_at": created_at.isoformat(),
        },
    )
    return {"status": "accepted"}


@router.post("/checkin", status_code=status.HTTP_201_CREATED)
async def check_in_at_workplace(body: WorkplaceCheckIn, user: StudentUser) -> dict:
    if not all(math.isfinite(value) for value in (body.latitude, body.longitude, body.accuracy_m)):
        raise HTTPException(status_code=422, detail="Coordinates and accuracy must be finite numbers.")
    if body.accuracy_m > 100:
        raise HTTPException(status_code=422, detail="Location accuracy must be 100 metres or better.")
    if body.photo_url and not is_owned_cloudinary_asset(
        body.photo_url,
        "checkin_photo",
        str(user.id),
        "image",
    ):
        raise HTTPException(status_code=422, detail="Check-in photos must be uploaded to your Cloudinary check-in folder.")

    placement = await active_placement(str(user.id))
    workplace_latitude = placement.get("gps_lat")
    workplace_longitude = placement.get("gps_lng")
    if workplace_latitude is None or workplace_longitude is None:
        raise HTTPException(status_code=409, detail="The workplace does not have registered coordinates.")

    distance = distance_metres(
        body.latitude,
        body.longitude,
        workplace_latitude,
        workplace_longitude,
    )
    verified = distance <= 200
    rows = await supabase_request(
        "POST",
        "checkins",
        payload={
            "student_id": str(user.id),
            "placement_id": placement["id"],
            "latitude": body.latitude,
            "longitude": body.longitude,
            "distance_m": distance,
            "status": "verified" if verified else "outside_workplace_area",
            "photo_url": body.photo_url,
        },
        prefer="return=representation",
    )
    checkin_id = rows[0]["id"] if rows else None
    return {
        "status": "Verified" if verified else "Outside workplace area",
        "distance_m": distance,
        "checkin_id": checkin_id,
    }
