# Endpoint providing offline career path recommendations based on tasks, skills, and evaluations.
from fastapi import APIRouter

from app.schemas.ai_schemas import CareerRecommendRequest, CareerRecommendResponse
from app.services.matching_service import recommend_career

router = APIRouter()


@router.post("/recommend", response_model=CareerRecommendResponse)
def recommend_career_endpoint(payload: CareerRecommendRequest) -> CareerRecommendResponse:
    return recommend_career(payload)
