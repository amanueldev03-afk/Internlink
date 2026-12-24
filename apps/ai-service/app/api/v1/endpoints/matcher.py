# Endpoint scoring student-to-internship fit using offline TF-IDF cosine similarity.
from fastapi import APIRouter

from app.schemas.ai_schemas import MatchRankRequest, MatchRankResponse
from app.services.matching_service import rank_internships

router = APIRouter()


@router.post("/rank", response_model=MatchRankResponse)
def rank_internships_endpoint(payload: MatchRankRequest) -> MatchRankResponse:
    return rank_internships(payload)
