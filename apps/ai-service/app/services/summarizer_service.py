# Offline extractive summarization service for weekly internship reports using TF-IDF.
import re

from sklearn.feature_extraction.text import TfidfVectorizer

from app.schemas.ai_schemas import SummarizeReportsRequest, SummarizeReportsResponse


def _split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+", text.strip())
    return [p.strip(" \t•-*–—") for p in parts if len(p.strip(" \t•-*–—")) >= 12]


def _top_sentences(sentences: list[str], limit: int) -> list[str]:
    if not sentences:
        return []
    deduped = list(dict.fromkeys(sentences))
    if len(deduped) <= limit:
        return deduped

    try:
        vectorizer = TfidfVectorizer(stop_words="english")
        matrix = vectorizer.fit_transform(deduped)
        scores = matrix.sum(axis=1).A1
    except ValueError:
        return deduped[:limit]

    ranked_indices = sorted(range(len(deduped)), key=lambda i: float(scores[i]), reverse=True)[:limit]
    # Keep chronological/original ordering among selected highlights for readability.
    ranked_indices.sort()
    return [deduped[i] for i in ranked_indices]


def summarize_reports(payload: SummarizeReportsRequest) -> SummarizeReportsResponse:
    ordered_reports = sorted(payload.reports, key=lambda r: r.weekNumber)

    completed_sentences: list[str] = []
    challenge_sentences: list[str] = []
    next_step_sentences: list[str] = []

    for report in ordered_reports:
        completed_sentences.extend(_split_sentences(report.tasksCompleted))
        if report.challenges:
            challenge_sentences.extend(_split_sentences(report.challenges))
        if report.nextWeekPlan:
            next_step_sentences.extend(_split_sentences(report.nextWeekPlan))

    completed_highlights = _top_sentences(completed_sentences, limit=4)
    key_challenges = _top_sentences(challenge_sentences, limit=3)
    recommended_next_steps = _top_sentences(next_step_sentences, limit=3)

    latest = ordered_reports[-1]
    ongoing_work: list[str] = []
    if latest.nextWeekPlan:
        ongoing_work = _top_sentences(_split_sentences(latest.nextWeekPlan), limit=2)
    elif latest.tasksCompleted:
        ongoing_work = _top_sentences(_split_sentences(latest.tasksCompleted), limit=2)

    if not recommended_next_steps:
        recommended_next_steps = [
            "Maintain consistent weekly documentation and share upcoming milestones with both advisors."
        ]

    subject = payload.projectTitle or "the internship project"
    week_range = (
        f"Week {ordered_reports[0].weekNumber}"
        if len(ordered_reports) == 1
        else f"Weeks {ordered_reports[0].weekNumber}–{ordered_reports[-1].weekNumber}"
    )

    executive_parts = [
        f"Across {len(ordered_reports)} progress report(s) ({week_range}) for {subject},"
    ]
    if completed_highlights:
        executive_parts.append(f"key completed work includes: {completed_highlights[0]}")
    else:
        executive_parts.append("work is actively progressing.")
    if key_challenges:
        executive_parts.append(f"Main noted challenge: {key_challenges[0]}")

    return SummarizeReportsResponse(
        totalReports=len(ordered_reports),
        executiveSummary=" ".join(executive_parts),
        completedHighlights=completed_highlights,
        ongoingWork=ongoing_work,
        keyChallenges=key_challenges,
        recommendedNextSteps=recommended_next_steps,
    )
