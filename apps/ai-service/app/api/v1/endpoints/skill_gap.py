# Endpoint computing missing skills and a prioritized learning roadmap.
from fastapi import APIRouter

from app.schemas.ai_schemas import SkillGapRequest, SkillGapResponse
from app.services.matching_service import analyze_skill_gap

router = APIRouter()


@router.post("/analyze", response_model=SkillGapResponse)
def analyze_skill_gap_endpoint(payload: SkillGapRequest) -> SkillGapResponse:
    return analyze_skill_gap(payload)
