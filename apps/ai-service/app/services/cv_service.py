# Local PDF parsing and skill extraction service powered by pdfplumber.
import base64
import binascii
import io
import re
from urllib.parse import urlparse

import httpx
import pdfplumber
from fastapi import HTTPException, status

from app.core.config import settings
from app.schemas.ai_schemas import CVParseRequest, CVParseResponse

TECHNICAL_SKILLS: list[str] = [
    "Python",
    "JavaScript",
    "TypeScript",
    "Java",
    "C",
    "C++",
    "C#",
    "Go",
    "Rust",
    "PHP",
    "Ruby",
    "Kotlin",
    "Swift",
    "Dart",
    "SQL",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "React",
    "Next.js",
    "Vue.js",
    "Angular",
    "Node.js",
    "Express",
    "NestJS",
    "FastAPI",
    "Django",
    "Flask",
    "Spring Boot",
    "Laravel",
    "Flutter",
    "React Native",
    "PostgreSQL",
    "MySQL",
    "MongoDB",
    "Redis",
    "SQLite",
    "Drizzle ORM",
    "GraphQL",
    "REST API",
    "Docker",
    "Kubernetes",
    "Linux",
    "Git",
    "GitHub Actions",
    "CI/CD",
    "AWS",
    "Azure",
    "Google Cloud",
    "Terraform",
    "Nginx",
    "Machine Learning",
    "Deep Learning",
    "NLP",
    "Computer Vision",
    "Data Science",
    "Data Analysis",
    "Pandas",
    "NumPy",
    "scikit-learn",
    "PyTorch",
    "TensorFlow",
    "Power BI",
    "Tableau",
    "Excel",
    "Cybersecurity",
    "Networking",
    "Microservices",
    "Unit Testing",
    "Pytest",
    "Jest",
    "Figma",
    "UI/UX",
    "Agile",
    "Scrum",
]

SOFT_SKILLS: list[str] = [
    "Communication",
    "Teamwork",
    "Leadership",
    "Problem Solving",
    "Critical Thinking",
    "Time Management",
    "Adaptability",
    "Collaboration",
    "Analytical Thinking",
    "Presentation",
    "Project Management",
    "Mentoring",
    "Attention to Detail",
    "Self-Motivation",
    "Creativity",
]

SECTION_HEADERS = {
    "education": ("education", "academic background", "academics", "qualifications"),
    "projects": ("projects", "academic projects", "personal projects", "portfolio", "capstone"),
    "certifications": ("certifications", "certificates", "licenses", "awards", "achievements"),
}

ALL_KNOWN_HEADERS = {
    "experience",
    "work experience",
    "skills",
    "technical skills",
    "soft skills",
    "summary",
    "objective",
    "references",
    "languages",
    "interests",
    "hobbies",
    "contact",
    "education",
    "academic background",
    "academics",
    "qualifications",
    "projects",
    "academic projects",
    "personal projects",
    "portfolio",
    "capstone",
    "certifications",
    "certificates",
    "licenses",
    "awards",
    "achievements",
}


def _skill_pattern(skill: str) -> re.Pattern[str]:
    escaped = re.escape(skill)
    return re.compile(rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])", re.IGNORECASE)


def extract_skills(text: str) -> tuple[list[str], list[str]]:
    tech_found = [skill for skill in TECHNICAL_SKILLS if _skill_pattern(skill).search(text)]
    soft_found = [skill for skill in SOFT_SKILLS if _skill_pattern(skill).search(text)]
    return tech_found, soft_found


def _extract_sections(text: str) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {"education": [], "projects": [], "certifications": []}
    current_section: str | None = None

    for raw_line in text.splitlines():
        line = raw_line.strip(" \t•-*–—")
        if not line:
            continue

        normalized = re.sub(r"[:\s]+$", "", line).lower()

        matched_target = None
        for key, aliases in SECTION_HEADERS.items():
            if normalized in aliases:
                matched_target = key
                break

        if matched_target is not None:
            current_section = matched_target
            continue

        if normalized in ALL_KNOWN_HEADERS:
            current_section = None
            continue

        if current_section and len(sections[current_section]) < 8:
            sections[current_section].append(line[:240])

    return sections


def _build_suggestions(
    text: str,
    technical_skills: list[str],
    soft_skills: list[str],
    sections: dict[str, list[str]],
) -> list[str]:
    suggestions: list[str] = []

    if len(technical_skills) < 5:
        suggestions.append(
            "Add more specific technical skills, languages, frameworks, and database tools you have used."
        )
    if len(soft_skills) < 2:
        suggestions.append(
            "Highlight soft skills (e.g., teamwork, communication, problem solving) supported by concrete examples."
        )
    if not sections["projects"]:
        suggestions.append(
            "Include a dedicated Projects section detailing capstone or personal builds with technologies and outcomes."
        )
    if not sections["education"]:
        suggestions.append(
            "Add a clear Education section listing your degree, department, university, and expected graduation year."
        )
    if not sections["certifications"]:
        suggestions.append(
            "Consider adding relevant certifications, online courses, hackathon awards, or club achievements."
        )
    if "github" not in text.lower() and "gitlab" not in text.lower():
        suggestions.append(
            "Include a GitHub or portfolio link so technical reviewers can inspect your code directly."
        )
    if not re.search(r"\b\d+\s*(%|percent|\+|users|projects|requests|ms|x)\b", text, re.IGNORECASE):
        suggestions.append(
            "Quantify your impact with metrics (e.g., performance gains, user counts, or test coverage)."
        )

    return suggestions


def _decode_base64_pdf(pdf_base64: str) -> bytes:
    cleaned = pdf_base64.strip()
    if "," in cleaned and cleaned.lower().startswith("data:application/pdf"):
        cleaned = cleaned.split(",", 1)[1]
    try:
        pdf_bytes = base64.b64decode(cleaned, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid base64-encoded PDF content.",
        ) from exc

    if len(pdf_bytes) > settings.max_pdf_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="PDF file exceeds the 10 MB size limit.",
        )
    return pdf_bytes


async def _download_pdf(pdf_url: str) -> bytes:
    parsed = urlparse(pdf_url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="pdfUrl must be a valid http or https URL.",
        )

    try:
        async with httpx.AsyncClient(
            timeout=settings.fetch_timeout_seconds,
            follow_redirects=True,
        ) as client:
            response = await client.get(pdf_url)
            response.raise_for_status()
            content = response.content
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to download PDF from pdfUrl: {exc}",
        ) from exc

    if len(content) > settings.max_pdf_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Downloaded PDF exceeds the 10 MB size limit.",
        )
    return content


def _extract_text_from_pdf_bytes(pdf_bytes: bytes) -> str:
    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            pages_text = [page.extract_text() or "" for page in pdf.pages]
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unable to parse PDF file: {exc}",
        ) from exc

    return "\n".join(pages_text).strip()


async def parse_cv(payload: CVParseRequest) -> CVParseResponse:
    if payload.pdfBase64:
        pdf_bytes = _decode_base64_pdf(payload.pdfBase64)
        text = _extract_text_from_pdf_bytes(pdf_bytes)
    elif payload.pdfUrl:
        pdf_bytes = await _download_pdf(payload.pdfUrl)
        text = _extract_text_from_pdf_bytes(pdf_bytes)
    else:
        text = (payload.rawText or "").strip()

    if not text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No readable text could be extracted from the provided CV.",
        )

    technical_skills, soft_skills = extract_skills(text)
    sections = _extract_sections(text)
    suggestions = _build_suggestions(text, technical_skills, soft_skills, sections)

    return CVParseResponse(
        extractedTextLength=len(text),
        technicalSkills=technical_skills,
        softSkills=soft_skills,
        education=sections["education"],
        projects=sections["projects"],
        certifications=sections["certifications"],
        suggestions=suggestions,
    )
