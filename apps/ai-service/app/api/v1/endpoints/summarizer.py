# Endpoint generating concise extractive summaries of student weekly progress reports locally.
from fastapi import APIRouter

from app.schemas.ai_schemas import SummarizeReportsRequest, SummarizeReportsResponse
from app.services.summarizer_service import summarize_reports

router = APIRouter()


@router.post("/summarize", response_model=SummarizeReportsResponse)
def summarize_reports_endpoint(payload: SummarizeReportsRequest) -> SummarizeReportsResponse:
    return summarize_reports(payload)
