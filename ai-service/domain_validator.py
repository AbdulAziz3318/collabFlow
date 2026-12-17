"""Validate model claims against text actually present in a resume."""

from typing import Any, Dict, List

from technology_ontology import canonical_domain


def _present(value: str, source: str) -> bool:
    return bool(value and value.casefold() in source.casefold())


def validate_llm_analysis(payload: Dict[str, Any], resume_text: str) -> Dict[str, Any]:
    skills: List[Dict[str, str]] = []
    seen_skills = set()
    for item in payload.get("skills", []):
        if not isinstance(item, dict):
            continue
        name = str(item.get("name", "")).strip()
        quote = str(item.get("evidence_quote", "")).strip()
        if not name or not quote or not _present(name, resume_text) or not _present(quote, resume_text):
            continue
        key = name.casefold()
        if key in seen_skills:
            continue
        seen_skills.add(key)
        skills.append({
            "name": name,
            "category": str(item.get("category", "other")).strip() or "other",
            "evidence_type": "confirmed",
            "source_type": (
                str(item.get("source_type", "resume")).strip().casefold()
                if str(item.get("source_type", "resume")).strip().casefold()
                in {"professional_experience", "employment", "experience", "project", "projects", "education", "certification", "certifications", "skills_section", "resume"}
                else "resume"
            ),
            "evidence_quote": quote,
        })

    evidence = []
    valid_domains = set()
    for item in payload.get("evidence", []):
        if not isinstance(item, dict):
            continue
        domain = canonical_domain(str(item.get("domain", "")).strip())
        quote = str(item.get("quote", "")).strip()
        supports = [
            str(skill).strip()
            for skill in item.get("supporting_skills", [])
            if str(skill).strip().casefold() in seen_skills
        ]
        if not domain or not quote or not _present(quote, resume_text) or not supports:
            continue
        valid_domains.add(domain)
        evidence.append({
            "domain": domain,
            "supporting_skills": supports,
            "quote": quote,
            "reason": str(item.get("reason", "")).strip()[:500],
        })

    relationships = []
    for item in payload.get("technology_relationships", []):
        if not isinstance(item, dict):
            continue
        quote = str(item.get("quote", "")).strip()
        technologies = [
            str(value).strip()
            for value in item.get("technologies", [])
            if str(value).strip() and _present(str(value).strip(), resume_text)
        ]
        if quote and _present(quote, resume_text) and len(technologies) >= 2:
            relationships.append({
                "name": str(item.get("name", "")).strip()[:160],
                "technologies": technologies,
                "quote": quote,
                "reason": str(item.get("reason", "")).strip()[:500],
            })

    scores = {}
    for domain, score in (payload.get("domain_scores", {}) or {}).items():
        canonical = canonical_domain(str(domain))
        if canonical in valid_domains:
            try:
                scores[canonical] = max(0.0, min(100.0, float(score)))
            except (TypeError, ValueError):
                continue

    proposed_domains = []
    for item in payload.get("proposed_domains", []):
        if isinstance(item, dict):
            name = str(item.get("name", "")).strip()
            reason = str(item.get("reason", "")).strip()
            if name and reason and any(
                evidence_item["domain"] == name for evidence_item in evidence
            ):
                proposed_domains.append({"name": name, "reason": reason[:500]})

    categories = {}
    for category, values in (payload.get("skill_categories", {}) or {}).items():
        valid = [
            str(value).strip()
            for value in values
            if str(value).strip().casefold() in seen_skills
        ]
        if valid:
            categories[str(category).strip()[:80]] = valid

    return {
        "skills": skills,
        "skill_categories": categories,
        "primary_domain": canonical_domain(str(payload.get("primary_domain", "")).strip()),
        "secondary_domain": canonical_domain(str(payload.get("secondary_domain", "")).strip()),
        "specialization": str(payload.get("specialization", "")).strip()[:160],
        "professional_role": str(payload.get("professional_role", "")).strip()[:160],
        "technology_ecosystem": str(payload.get("technology_ecosystem", "")).strip()[:160],
        "technology_relationships": relationships,
        "domain_scores": scores,
        "evidence": evidence,
        "recommendations": [
            str(item).strip()[:240]
            for item in payload.get("recommendations", [])
            if isinstance(item, str) and item.strip()
        ][:12],
        "proposed_domains": proposed_domains,
        "supported_domains": sorted(valid_domains),
    }
