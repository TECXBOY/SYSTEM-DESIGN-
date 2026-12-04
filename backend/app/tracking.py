import math
from datetime import date, datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from .auth import AuthenticatedUser, require_roles
from .database import supabase_request


router = APIRouter(prefix="/location", tags=["Coordinator tracking"])
StaffUser = Annotated[AuthenticatedUser, Depends(require_roles("admin", "coordinator"))]


def id_filter(ids: list[UUID]) -> str:
    return f"in.({','.join(str(item) for item in ids)})"


async def accessible_students(user: AuthenticatedUser) -> list[dict]:
    if user.role == "admin":
        return await supabase_request(
            "GET",
            "profiles",
            params={"role": "eq.student", "select": "id,full_name", "order": "full_name"},
        )

    assignments = await supabase_request(
        "GET",
        "coordinator_assignments",
        params={
            "coordinator_id": f"eq.{user.id}",
            "select": "student_id",
        },
    )
    student_ids = list({UUID(item["student_id"]) for item in assignments or []})
    if not student_ids:
        return []
    return await supabase_request(
        "GET",
        "profiles",
        params={
            "id": id_filter(student_ids),
            "role": "eq.student",
            "select": "id,full_name",
            "order": "full_name",
        },
    )


async def audit_tracking_view(user: AuthenticatedUser, action: str, student_ids: list[str]) -> None:
    if not student_ids:
        return
    await supabase_request(
        "POST",
        "audit_logs",
        payload=[
            {
                "actor_id": str(user.id),
                "action": action,
                "table_name": "location_pings",
                "record_id": student_id,
                "new_data": {"student_id": student_id},
            }
            for student_id in student_ids
        ],
        prefer="return=minimal",
    )


def distance_metres(latitude: float, longitude: float, workplace_lat: float | None, workplace_lng: float | None) -> float | None:
    if workplace_lat is None or workplace_lng is None:
        return None
    earth_radius_m = 6_371_000
    lat1, lat2 = math.radians(latitude), math.radians(workplace_lat)
    delta_lat = lat2 - lat1
    delta_lng = math.radians(workplace_lng - longitude)
    haversine = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin(delta_lng / 2) ** 2
    )
    haversine = min(1.0, max(0.0, haversine))
    return round(earth_radius_m * 2 * math.atan2(math.sqrt(haversine), math.sqrt(1 - haversine)), 1)


@router.get("/latest")
async def latest_locations(user: StaffUser) -> dict:
    students = await accessible_students(user)
    student_ids = [UUID(item["id"]) for item in students]
    ids_as_text = [str(item) for item in student_ids]
    await audit_tracking_view(user, "view_live_tracking", ids_as_text)

    if not students:
        return {"students": []}

    today = date.today().isoformat()
    placements = await supabase_request(
        "GET",
        "placements",
        params={
            "student_id": id_filter(student_ids),
            "start_date": f"lte.{today}",
            "expected_end_date": f"gte.{today}",
            "select": "id,student_id,organization_id,gps_lat,gps_lng,start_date,expected_end_date",
            "order": "start_date.desc",
        },
    )
    placements_by_student: dict[str, dict] = {}
    for placement in placements or []:
        placements_by_student.setdefault(placement["student_id"], placement)

    active_student_ids = [UUID(value) for value in placements_by_student]
    pings = []
    if active_student_ids:
        pings = await supabase_request(
            "POST",
            "rpc/location_latest_for_students",
            payload={"p_student_ids": [str(item) for item in active_student_ids]},
        )

    organization_ids = list({
        UUID(placement["organization_id"])
        for placement in placements_by_student.values()
        if placement.get("organization_id")
    })
    organizations_by_id: dict[str, dict] = {}
    if organization_ids:
        organizations = await supabase_request(
            "GET",
            "organizations",
            params={
                "id": id_filter(organization_ids),
                "select": "id,name",
            },
        )
        organizations_by_id = {item["id"]: item for item in organizations or []}

    pings_by_student = {item["student_id"]: item for item in pings or []}
    now = datetime.now(timezone.utc)
    result = []
    for student in students:
        student_id = student["id"]
        placement = placements_by_student.get(student_id)
        ping = pings_by_student.get(student_id)
        created_at = datetime.fromisoformat(ping["created_at"].replace("Z", "+00:00")) if ping else None
        recorded_at = ping["recorded_at"] if ping else None
        if created_at and created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        distance = distance_metres(
            ping["latitude"],
            ping["longitude"],
            placement.get("gps_lat") if placement else None,
            placement.get("gps_lng") if placement else None,
        ) if ping else None
        result.append({
            "student_id": student_id,
            "student_name": student.get("full_name") or "Student",
            "placement_id": placement.get("id") if placement else None,
            "organization_name": organizations_by_id.get(placement.get("organization_id"), {}).get("name") if placement else None,
            "workplace_latitude": placement.get("gps_lat") if placement else None,
            "workplace_longitude": placement.get("gps_lng") if placement else None,
            "latitude": ping.get("latitude") if ping else None,
            "longitude": ping.get("longitude") if ping else None,
            "accuracy_m": ping.get("accuracy_m") if ping else None,
            "recorded_at": recorded_at,
            "last_seen": ping.get("created_at") if ping else None,
            "distance_from_workplace_m": distance,
            "online": bool(created_at and now - created_at <= timedelta(minutes=2)),
        })
    return {"students": result}


@router.get("/history/{student_id}")
async def location_history(
    student_id: UUID,
    user: StaffUser,
    minutes: Annotated[int, Query(ge=1, le=30)] = 30,
) -> dict:
    students = await accessible_students(user)
    if str(student_id) not in {item["id"] for item in students}:
        raise HTTPException(status_code=403, detail="You are not assigned to view this student's location history.")

    await audit_tracking_view(user, "view_location_history", [str(student_id)])
    since = (datetime.now(timezone.utc) - timedelta(minutes=minutes)).isoformat()
    points = await supabase_request(
        "GET",
        "location_pings",
        params={
            "student_id": f"eq.{student_id}",
            "recorded_at": f"gte.{since}",
            "select": "latitude,longitude,accuracy_m,recorded_at",
            "order": "recorded_at.asc",
            "limit": "500",
        },
    )
    return {"student_id": str(student_id), "minutes": minutes, "points": points or []}
