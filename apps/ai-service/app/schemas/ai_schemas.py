# Pydantic v2 request and response schemas for all offline AI endpoints.
from pydantic import BaseModel, ConfigDict, Field, model_validator


# ---------------------------------------------------------------------------
# 1. CV Parser
# ---------------------------------------------------------------------------
class CVParseRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    pdfBase64: str | None = Field(default=None, description="Base64-encoded PDF bytes.")
    pdfUrl: str | None = Field(default=None, description="HTTPS/HTTP URL pointing to a PDF file.")
    rawText: str | None = Field(
        default=None,
        description="Optional pre-extracted CV text (for quick fallback/testing).",
    )

    @model_validator(mode="after")
    def require_one_source(self) -> "CVParseRequest":
        if not self.pdfBase64 and not self.pdfUrl and not self.rawText:
            raise ValueError("Provide at least one of pdfBase64, pdfUrl, or rawText.")
        return self


class CVParseResponse(BaseModel):
    extractedTextLength: int
    technicalSkills: list[str]
    softSkills: list[str]
    education: list[str]
    projects: list[str]
    certifications: list[str]
    suggestions: list[str]


# ---------------------------------------------------------------------------
# 2. Internship Matcher & Ranking
# ---------------------------------------------------------------------------
class StudentMatchProfile(BaseModel):
    skills: list[str] = Field(default_factory=list)
    softSkills: list[str] = Field(default_factory=list)
    interests: list[str] = Field(default_factory=list)
    careerGoals: str | None = None
    bio: str | None = None
    projectsText: str | None = None
    degreeProgram: str | None = None


class InternshipCandidate(BaseModel):
    id: str
    title: str
    description: str
    requiredSkills: list[str] = Field(default_factory=list)
    location: str | None = None
    isRemote: bool = False


class MatchRankRequest(BaseModel):
    student: StudentMatchProfile
    internships: list[InternshipCandidate]


class RankedInternship(BaseModel):
    internshipId: str
    title: str
    matchScore: float = Field(ge=0, le=100)
    semanticScore: float = Field(ge=0, le=100)
    skillOverlapScore: float = Field(ge=0, le=100)
    matchedSkills: list[str]
    missingSkills: list[str]


class MatchRankResponse(BaseModel):
    rankedInternships: list[RankedInternship]


# ---------------------------------------------------------------------------
# 3. Skill Gap Analysis
# ---------------------------------------------------------------------------
class SkillGapRequest(BaseModel):
    studentSkills: list[str] = Field(default_factory=list)
    studentSoftSkills: list[str] = Field(default_factory=list)
    targetTitle: str
    targetDescription: str = ""
    requiredSkills: list[str] = Field(default_factory=list)


class LearningRoadmapItem(BaseModel):
    skill: str
    priority: str
    estimatedWeeks: int
    recommendedAction: str


class SkillGapResponse(BaseModel):
    targetTitle: str
    readinessScore: float = Field(ge=0, le=100)
    matchedSkills: list[str]
    missingSkills: list[str]
    roadmap: list[LearningRoadmapItem]


# ---------------------------------------------------------------------------
# 4. Progress Report Summarizer
# ---------------------------------------------------------------------------
class WeeklyReportInput(BaseModel):
    weekNumber: int
    tasksCompleted: str
    challenges: str | None = None
    nextWeekPlan: str | None = None
    status: str | None = None


class SummarizeReportsRequest(BaseModel):
    projectTitle: str | None = None
    reports: list[WeeklyReportInput] = Field(min_length=1)


class SummarizeReportsResponse(BaseModel):
    totalReports: int
    executiveSummary: str
    completedHighlights: list[str]
    ongoingWork: list[str]
    keyChallenges: list[str]
    recommendedNextSteps: list[str]


# ---------------------------------------------------------------------------
# 5. Career Advisor
# ---------------------------------------------------------------------------
class CareerRecommendRequest(BaseModel):
    skills: list[str] = Field(default_factory=list)
    softSkills: list[str] = Field(default_factory=list)
    completedTasks: list[str] = Field(default_factory=list)
    projectTitle: str | None = None
    projectDescription: str | None = None
    companyScore: float | None = Field(default=None, ge=0, le=100)
    academicScore: float | None = Field(default=None, ge=0, le=100)
    weightedTotal: float | None = Field(default=None, ge=0, le=100)
    interests: list[str] = Field(default_factory=list)
    careerGoals: str | None = None


class RecommendedRole(BaseModel):
    role: str
    fitScore: float = Field(ge=0, le=100)
    reason: str


class CareerRecommendResponse(BaseModel):
    currentLevel: str
    demonstratedSkills: list[str]
    skillsToImprove: list[str]
    recommendedRoles: list[RecommendedRole]
    nextSteps: list[str]
