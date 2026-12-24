# Endpoint extracting structured skills, education, and experience from PDF CVs via pdfplumber.
from fastapi import APIRouter

from app.schemas.ai_schemas import CVParseRequest, CVParseResponse
from app.services.cv_service import parse_cv

router = APIRouter()


@router.post("/parse", response_model=CVParseResponse)
async def parse_cv_endpoint(payload: CVParseRequest) -> CVParseResponse:
    return await parse_cv(payload)
