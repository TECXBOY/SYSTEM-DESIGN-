import os
import re
import time
from typing import Annotated, Literal
from urllib.parse import quote, unquote, urlsplit
from uuid import uuid4

import cloudinary.utils
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict

from .auth import AuthenticatedUser, require_user


router = APIRouter(prefix="/media", tags=["Media"])
MediaPurpose = Literal["checkin_photo", "report_attachment", "profile_picture"]
MediaContentType = Literal["image/jpeg", "image/png", "image/webp", "application/pdf"]
MediaUser = Annotated[AuthenticatedUser, Depends(require_user)]


class MediaSignatureRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    purpose: MediaPurpose
    content_type: MediaContentType


def is_owned_cloudinary_asset(url: str, purpose: str, user_id: str, resource_type: str) -> bool:
    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    parsed = urlsplit(url)
    if (
        parsed.scheme != "https"
        or parsed.hostname != "res.cloudinary.com"
        or parsed.netloc != "res.cloudinary.com"
        or parsed.query
        or parsed.fragment
        or not cloud_name
    ):
        return False
    path = unquote(parsed.path)
    prefix = f"/{cloud_name}/{resource_type}/upload/"
    if not path.startswith(prefix):
        return False

    segments = path[len(prefix):].split("/")
    if any(segment in {".", ".."} for segment in segments):
        return False
    version_index = next(
        (index for index, segment in enumerate(segments) if re.fullmatch(r"v[0-9]+", segment)),
        None,
    )
    if version_index is None:
        return False
    asset_path = "/".join(segments[version_index + 1:])
    expected_folder = f"digital-leap/{purpose}/{user_id}/"
    return asset_path.startswith(expected_folder) and len(asset_path) > len(expected_folder)


@router.post("/sign")
async def sign_upload_parameters(body: MediaSignatureRequest, user: MediaUser) -> dict[str, str | int]:
    cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    api_key = os.getenv("CLOUDINARY_API_KEY", "").strip()
    api_secret = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    preset_names = {
        "checkin_photo": "CLOUDINARY_CHECKIN_PHOTO_UPLOAD_PRESET",
        "report_attachment": "CLOUDINARY_REPORT_ATTACHMENT_UPLOAD_PRESET",
        "profile_picture": "CLOUDINARY_PROFILE_PICTURE_UPLOAD_PRESET",
    }
    upload_preset = os.getenv(preset_names[body.purpose], "").strip()
    if not cloud_name or not api_key or not api_secret or not upload_preset or not re.fullmatch(r"[A-Za-z0-9_-]+", cloud_name):
        raise HTTPException(status_code=503, detail="Cloudinary uploads are not configured.")

    if body.purpose != "report_attachment" and body.content_type == "application/pdf":
        raise HTTPException(status_code=422, detail="This upload purpose accepts image files only.")

    resource_type = "raw" if body.content_type == "application/pdf" else "image"
    folder = f"digital-leap/{body.purpose}/{user.id}"
    public_id = f"{folder}/{uuid4().hex}" + (".pdf" if resource_type == "raw" else "")
    timestamp = int(time.time())
    signed_parameters = {
        "asset_folder": folder,
        "public_id": public_id,
        "timestamp": timestamp,
        "upload_preset": upload_preset,
        "overwrite": "false",
    }
    signature = cloudinary.utils.api_sign_request(signed_parameters, api_secret)
    upload_url = (
        f"https://api.cloudinary.com/v1_1/{quote(cloud_name, safe='')}"
        f"/{resource_type}/upload"
    )
    return {
        "cloud_name": cloud_name,
        "api_key": api_key,
        "timestamp": timestamp,
        "signature": signature,
        "asset_folder": folder,
        "public_id": public_id,
        "upload_preset": upload_preset,
        "overwrite": "false",
        "resource_type": resource_type,
        "upload_url": upload_url,
    }
