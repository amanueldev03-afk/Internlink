# FastAPI application entrypoint exposing open /health check and authenticated v1 AI routes.
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import settings

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Offline open-source NLP/ML microservice for InternLink.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Internal-API-Key"],
)


# Public health endpoint (used by uptime monitors / load balancers).
@app.get("/health", tags=["Health"])
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "internlink-ai-service",
        "version": settings.app_version,
    }


app.include_router(api_v1_router)
