# Aggregates all v1 AI endpoint routers under /api/v1 protected by internal API key auth.
from fastapi import APIRouter, Depends

from app.api.v1.endpoints import career_advisor, cv_parser, matcher, skill_gap, summarizer
from app.core.security import verify_internal_api_key

api_v1_router = APIRouter(
    prefix="/api/v1",
    dependencies=[Depends(verify_internal_api_key)],
)

api_v1_router.include_router(cv_parser.router, prefix="/cv", tags=["CV Parser"])
api_v1_router.include_router(matcher.router, prefix="/match", tags=["Matching"])
api_v1_router.include_router(skill_gap.router, prefix="/skill-gap", tags=["Skill Gap"])
api_v1_router.include_router(summarizer.router, prefix="/reports", tags=["Report Summarizer"])
api_v1_router.include_router(career_advisor.router, prefix="/career", tags=["Career Advisor"])
