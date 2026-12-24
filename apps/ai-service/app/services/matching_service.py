# Offline matching, skill-gap, and career recommendation engine using scikit-learn TF-IDF.
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.schemas.ai_schemas import (
    CareerRecommendRequest,
    CareerRecommendResponse,
    LearningRoadmapItem,
    MatchRankRequest,
    MatchRankResponse,
    RankedInternship,
    RecommendedRole,
    SkillGapRequest,
    SkillGapResponse,
)
from app.services.cv_service import extract_skills

ROLE_PROFILES: list[tuple[str, list[str]]] = [
    (
        "Backend Software Engineer",
        ["Node.js", "Express", "TypeScript", "Python", "FastAPI", "PostgreSQL", "SQL", "REST API", "Redis", "Docker", "Microservices"],
    ),
    (
        "Frontend Engineer",
        ["React", "TypeScript", "JavaScript", "HTML", "CSS", "Tailwind CSS", "Next.js", "Vue.js", "UI/UX", "Figma"],
    ),
    (
        "Full-Stack Developer",
        ["React", "TypeScript", "Node.js", "Express", "PostgreSQL", "SQL", "REST API", "Docker", "Git", "Tailwind CSS"],
    ),
    (
        "Data Analyst / BI Engineer",
        ["Python", "SQL", "Pandas", "NumPy", "Data Analysis", "Power BI", "Tableau", "Excel", "PostgreSQL"],
    ),
    (
        "Machine Learning / AI Engineer",
        ["Python", "Machine Learning", "Deep Learning", "NLP", "scikit-learn", "PyTorch", "TensorFlow", "Pandas", "NumPy", "FastAPI"],
    ),
    (
        "DevOps / Cloud Engineer",
        ["Docker", "Kubernetes", "Linux", "CI/CD", "GitHub Actions", "AWS", "Azure", "Google Cloud", "Terraform", "Nginx"],
    ),
    (
        "Mobile App Developer",
        ["Flutter", "Dart", "React Native", "Kotlin", "Swift", "REST API", "Git", "UI/UX"],
    ),
    (
        "Cybersecurity Analyst",
        ["Cybersecurity", "Networking", "Linux", "Python", "Docker", "AWS"],
    ),
    (
        "QA / Test Automation Engineer",
        ["Unit Testing", "Pytest", "Jest", "CI/CD", "Git", "REST API", "JavaScript", "Python"],
    ),
]


def _normalize_skill_map(skills: list[str]) -> dict[str, str]:
    return {s.strip().lower(): s.strip() for s in skills if s and s.strip()}


def _compute_skill_overlap(student_skills: list[str], required_skills: list[str]) -> tuple[list[str], list[str], float]:
    student_map = _normalize_skill_map(student_skills)
    required_map = _normalize_skill_map(required_skills)

    if not required_map:
        return [], [], 50.0

    matched: list[str] = []
    missing: list[str] = []
    for norm, label in required_map.items():
        if norm in student_map:
            matched.append(label)
        else:
            missing.append(label)

    score = (len(matched) / len(required_map)) * 100.0
    return matched, missing, round(score, 2)


def rank_internships(payload: MatchRankRequest) -> MatchRankResponse:
    if not payload.internships:
        return MatchRankResponse(rankedInternships=[])

    student_text_parts = [
        " ".join(payload.student.skills),
        " ".join(payload.student.softSkills),
        " ".join(payload.student.interests),
        payload.student.careerGoals or "",
        payload.student.bio or "",
        payload.student.projectsText or "",
        payload.student.degreeProgram or "",
    ]
    student_doc = " ".join(p for p in student_text_parts if p).strip() or "student software engineering"

    internship_docs = [
        " ".join(
            [
                item.title,
                item.description,
                " ".join(item.requiredSkills),
                item.location or "",
                "remote" if item.isRemote else "",
            ]
        ).strip()
        for item in payload.internships
    ]

    try:
        vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        tfidf_matrix = vectorizer.fit_transform([student_doc, *internship_docs])
        similarities = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
    except ValueError:
        similarities = [0.0] * len(payload.internships)

    student_all_skills = [*payload.student.skills, *payload.student.softSkills]

    ranked: list[RankedInternship] = []
    for item, raw_sim in zip(payload.internships, similarities):
        semantic_score = round(max(0.0, min(1.0, float(raw_sim))) * 100.0, 2)

        inferred_req = list(item.requiredSkills)
        if not inferred_req:
            tech, _ = extract_skills(f"{item.title} {item.description}")
            inferred_req = tech

        matched, missing, overlap_score = _compute_skill_overlap(student_all_skills, inferred_req)

        # Blend explicit skill overlap (65%) with TF-IDF semantic similarity (35%).
        combined = round(overlap_score * 0.65 + semantic_score * 0.35, 2)
        combined = max(0.0, min(100.0, combined))

        ranked.append(
            RankedInternship(
                internshipId=item.id,
                title=item.title,
                matchScore=combined,
                semanticScore=semantic_score,
                skillOverlapScore=overlap_score,
                matchedSkills=matched,
                missingSkills=missing,
            )
        )

    ranked.sort(key=lambda r: (r.matchScore, r.skillOverlapScore), reverse=True)
    return MatchRankResponse(rankedInternships=ranked)


def analyze_skill_gap(payload: SkillGapRequest) -> SkillGapResponse:
    required = list(payload.requiredSkills)
    if not required:
        tech, soft = extract_skills(f"{payload.targetTitle} {payload.targetDescription}")
        required = [*tech, *soft]

    student_skills = [*payload.studentSkills, *payload.studentSoftSkills]
    matched, missing, readiness = _compute_skill_overlap(student_skills, required)

    roadmap: list[LearningRoadmapItem] = []
    for idx, skill in enumerate(missing):
        if idx < 2:
            priority = "HIGH"
            weeks = 2
        elif idx < 5:
            priority = "MEDIUM"
            weeks = 2
        else:
            priority = "LOW"
            weeks = 1

        roadmap.append(
            LearningRoadmapItem(
                skill=skill,
                priority=priority,
                estimatedWeeks=weeks,
                recommendedAction=(
                    f"Complete a hands-on tutorial covering {skill} fundamentals and build one "
                    f"small feature demonstrating {skill} for {payload.targetTitle}."
                ),
            )
        )

    return SkillGapResponse(
        targetTitle=payload.targetTitle,
        readinessScore=readiness,
        matchedSkills=matched,
        missingSkills=missing,
        roadmap=roadmap,
    )


def recommend_career(payload: CareerRecommendRequest) -> CareerRecommendResponse:
    combined_text = " ".join(
        [
            payload.projectTitle or "",
            payload.projectDescription or "",
            " ".join(payload.completedTasks),
            " ".join(payload.interests),
            payload.careerGoals or "",
        ]
    )

    extracted_tech, extracted_soft = extract_skills(combined_text)

    demonstrated_map = _normalize_skill_map(
        [*payload.skills, *payload.softSkills, *extracted_tech, *extracted_soft]
    )
    demonstrated = sorted(demonstrated_map.values())

    score = payload.weightedTotal
    if score is None:
        parts = [s for s in [payload.companyScore, payload.academicScore] if s is not None]
        score = sum(parts) / len(parts) if parts else None

    if score is not None and score >= 85 and len(demonstrated) >= 6:
        level = "Strong Junior / Job-Ready"
    elif score is not None and score >= 70:
        level = "Developing Junior"
    elif len(demonstrated) >= 4:
        level = "Early Career / Intern Graduate"
    else:
        level = "Foundation Builder"

    role_scores: list[RecommendedRole] = []
    top_missing_skills: dict[str, int] = {}

    for role_name, core_skills in ROLE_PROFILES:
        matched, missing, overlap = _compute_skill_overlap(demonstrated, core_skills)
        # Boost slightly if the role aligns with stated interests/goals
        goal_blob = f"{' '.join(payload.interests)} {payload.careerGoals or ''}".lower()
        interest_bonus = 10.0 if any(tok in goal_blob for tok in role_name.lower().split("/")[0].split()) else 0.0
        fit = round(min(100.0, overlap + interest_bonus), 2)

        if matched:
            reason = f"Strong match based on demonstrated skills: {', '.join(matched[:4])}."
        else:
            reason = f"Adjacent growth track; start by building fundamentals in {', '.join(core_skills[:3])}."

        role_scores.append(RecommendedRole(role=role_name, fitScore=fit, reason=reason))

        if overlap >= 20:
            for m in missing[:3]:
                top_missing_skills[m] = top_missing_skills.get(m, 0) + 1

    role_scores.sort(key=lambda r: r.fitScore, reverse=True)
    top_roles = role_scores[:3]

    if not top_missing_skills and top_roles:
        # Fallback: recommend top skills from the highest-ranked role
        _, fallback_core = next(
            (r for r in ROLE_PROFILES if r[0] == top_roles[0].role),
            ROLE_PROFILES[0],
        )
        _, fallback_missing, _ = _compute_skill_overlap(demonstrated, fallback_core)
        skills_to_improve = fallback_missing[:5]
    else:
        skills_to_improve = [
            k for k, _ in sorted(top_missing_skills.items(), key=lambda kv: kv[1], reverse=True)
        ][:5]

    next_steps: list[str] = []
    if top_roles:
        next_steps.append(
            f"Target entry-level {top_roles[0].role} openings and tailor your CV to highlight your internship project."
        )
    if skills_to_improve:
        next_steps.append(
            f"Prioritize hands-on practice in {', '.join(skills_to_improve[:3])} over the next 4–6 weeks."
        )
    if score is not None and score < 70:
        next_steps.append(
            "Focus on code quality, documentation, and weekly status reporting habits before your next technical interview."
        )
    else:
        next_steps.append(
            "Publish your internship case study (architecture, metrics, and lessons learned) on GitHub or LinkedIn."
        )
    next_steps.append(
        "Request a short written endorsement from your company advisor covering your technical deliverables."
    )

    return CareerRecommendResponse(
        currentLevel=level,
        demonstratedSkills=demonstrated,
        skillsToImprove=skills_to_improve,
        recommendedRoles=top_roles,
        nextSteps=next_steps,
    )
