import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .location_student import router as student_location_router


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


@app.get("/health", tags=["Operations"])
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "digital-leap-api"}
