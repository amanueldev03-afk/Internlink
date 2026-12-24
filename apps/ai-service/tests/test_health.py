# Pytest suite verifying /health, internal API key auth, and all 5 offline AI endpoints.
import base64

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app

TEST_SECRET = "test-internal-service-secret-123456"
settings.internal_service_secret = TEST_SECRET

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-API-Key": TEST_SECRET}


def _make_minimal_pdf(text: str) -> bytes:
    """Create a tiny valid single-page PDF containing readable text for pdfplumber."""
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 40 720 Td ({escaped}) Tj ET".encode("latin-1")

    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        f"4 0 obj << /Length {len(stream)} >> stream\n".encode("latin-1")
        + stream
        + b"\nendstream endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n".encode("latin-1"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("latin-1"))

    pdf.extend(
        f"trailer << /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return bytes(pdf)


def test_health_is_open() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "internlink-ai-service"


def test_internal_api_key_auth() -> None:
    payload = {"rawText": "Python PostgreSQL Teamwork"}
    missing = client.post("/api/v1/cv/parse", json=payload)
    assert missing.status_code == 401

    wrong = client.post(
        "/api/v1/cv/parse",
        json=payload,
        headers={"X-Internal-API-Key": "wrong-secret"},
    )
    assert wrong.status_code == 403


def test_cv_parse_pdf_base64() -> None:
    pdf_bytes = _make_minimal_pdf(
        "Skills: Python, TypeScript, React, PostgreSQL, Docker, Teamwork, Communication"
    )
    encoded = base64.b64encode(pdf_bytes).decode("ascii")

    response = client.post(
        "/api/v1/cv/parse",
        json={"pdfBase64": encoded},
        headers=AUTH_HEADERS,
    )
    assert response.status_code == 200
    data = response.json()
    assert "Python" in data["technicalSkills"]
    assert "PostgreSQL" in data["technicalSkills"]
    assert "Teamwork" in data["softSkills"]
    assert isinstance(data["suggestions"], list)


def test_match_rank_orders_best_fit_first() -> None:
    response = client.post(
        "/api/v1/match/rank",
        json={
            "student": {
                "skills": ["TypeScript", "Node.js", "PostgreSQL", "Express"],
                "interests": ["Backend Engineering"],
                "careerGoals": "Build reliable REST APIs",
            },
            "internships": [
                {
                    "id": "prog-mobile",
                    "title": "Mobile Flutter Intern",
                    "description": "Build cross-platform mobile apps with Flutter and Dart.",
                    "requiredSkills": ["Flutter", "Dart", "Firebase"],
                },
                {
                    "id": "prog-backend",
                    "title": "Backend Node.js Intern",
                    "description": "Develop REST APIs using TypeScript, Express, and PostgreSQL.",
                    "requiredSkills": ["TypeScript", "Node.js", "PostgreSQL", "Docker"],
                },
            ],
        },
        headers=AUTH_HEADERS,
    )
    assert response.status_code == 200
    ranked = response.json()["rankedInternships"]
    assert len(ranked) == 2
    assert ranked[0]["internshipId"] == "prog-backend"
    assert ranked[0]["matchScore"] > ranked[1]["matchScore"]
    assert "Docker" in ranked[0]["missingSkills"]


def test_skill_gap_analyze() -> None:
    response = client.post(
        "/api/v1/skill-gap/analyze",
        json={
            "studentSkills": ["Python", "SQL"],
            "targetTitle": "Backend FastAPI Engineer",
            "requiredSkills": ["Python", "SQL", "FastAPI", "Docker", "Redis"],
        },
        headers=AUTH_HEADERS,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["readinessScore"] == 40.0
    assert set(data["missingSkills"]) == {"FastAPI", "Docker", "Redis"}
    assert len(data["roadmap"]) == 3
    assert data["roadmap"][0]["priority"] == "HIGH"


def test_reports_summarize() -> None:
    response = client.post(
        "/api/v1/reports/summarize",
        json={
            "projectTitle": "InternLink API",
            "reports": [
                {
                    "weekNumber": 1,
                    "tasksCompleted": "Designed the Drizzle PostgreSQL schema and configured Better-Auth sessions.",
                    "challenges": "Aligning Zod validation with Express 5 read-only query getter.",
                    "nextWeekPlan": "Implement internship opportunities and approval workflows.",
                },
                {
                    "weekNumber": 2,
                    "tasksCompleted": "Implemented internship CRUD, student applications, and conditional Dean escalation.",
                    "challenges": "Preventing race conditions when reserving the final internship slot.",
                    "nextWeekPlan": "Add automated PDF acceptance letters and clearance checklists.",
                },
            ],
        },
        headers=AUTH_HEADERS,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["totalReports"] == 2
    assert len(data["completedHighlights"]) >= 1
    assert len(data["keyChallenges"]) >= 1
    assert len(data["recommendedNextSteps"]) >= 1


def test_career_recommend() -> None:
    response = client.post(
        "/api/v1/career/recommend",
        json={
            "skills": ["TypeScript", "Node.js", "PostgreSQL", "Express", "React", "Docker"],
            "softSkills": ["Teamwork", "Communication"],
            "completedTasks": ["Built REST API endpoints and wrote unit tests with Jest."],
            "projectTitle": "University Internship Platform",
            "companyScore": 88,
            "academicScore": 84,
            "weightedTotal": 86,
            "interests": ["Backend Engineering"],
            "careerGoals": "Grow into a Backend Software Engineer",
        },
        headers=AUTH_HEADERS,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["currentLevel"] == "Strong Junior / Job-Ready"
    assert len(data["recommendedRoles"]) == 3
    assert data["recommendedRoles"][0]["fitScore"] > 0
    assert len(data["nextSteps"]) >= 2
