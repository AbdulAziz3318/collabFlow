"""Resume text preparation and privacy-conscious evidence extraction."""

import re
from typing import Dict

from technology_ontology import TECHNOLOGY_CATEGORIES


def redact_personal_information(text: str) -> str:
    lines = text.splitlines()
    if lines and re.fullmatch(r"\s*[A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){1,3}\s*", lines[0]):
        lines[0] = "[REDACTED NAME]"
    redacted = "\n".join(lines)
    redacted = re.sub(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", "[REDACTED EMAIL]", redacted, flags=re.I)
    redacted = re.sub(r"(?:\+?\d[\d\s().-]{7,}\d)", "[REDACTED PHONE]", redacted)
    redacted = re.sub(r"https?://\S+|www\.\S+", "[REDACTED URL]", redacted, flags=re.I)
    redacted = re.sub(
        r"(?im)^\s*(?:address|street|city|date of birth|dob)\s*[:\-].*$",
        "[REDACTED PERSONAL DETAIL]",
        redacted,
    )
    return redacted[:18000]


def build_llm_resume_context(text: str) -> str:
    redacted = redact_personal_information(text)
    return redacted.strip()


def group_known_skills(skills: list[str]) -> Dict[str, list[str]]:
    grouped = {category: [] for category in TECHNOLOGY_CATEGORIES}
    for skill in skills:
        lower = skill.casefold()
        assigned = False
        for category, terms in TECHNOLOGY_CATEGORIES.items():
            if any(term.casefold() in lower or lower in term.casefold() for term in terms):
                grouped[category].append(skill)
                assigned = True
        if not assigned:
            grouped.setdefault("other", []).append(skill)
    return {category: values for category, values in grouped.items() if values}
