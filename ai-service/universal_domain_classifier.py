"""Combine rule-based resume classification with validated LLM context."""

from typing import Any, Dict

from domain_validator import validate_llm_analysis
from llm_resume_analyzer import analyze_resume_with_llm
from optional_text_classifier import predict_domain_scores
from resume_evidence_analyzer import group_known_skills
from technology_ontology import (
    DOMAIN_SKILL_MAP,
    DOMAIN_TAXONOMY,
    canonical_domain,
    detect_ecosystem,
)

FALLBACK_SPECIALIZATIONS = {
    "Frontend Development": "Frontend Developer",
    "Backend Development": "Backend Developer",
    "Full Stack Development": "Full Stack Developer",
    "AI and Machine Learning": "AI/ML Engineer",
    "Data Science": "Data Scientist",
    "Data Analytics and Business Intelligence": "Data Analyst",
    "Cloud Engineering": "Cloud Engineer",
    "DevOps": "DevOps Engineer",
    "Cybersecurity": "Cybersecurity Analyst",
    "Mobile Application Development": "Mobile App Developer",
    "Microsoft Power Platform": "Power Platform Developer",
    "Microsoft Dynamics 365": "Dynamics 365 Developer",
    "Enterprise Application Development": "Enterprise Application Developer",
    "CRM Development": "CRM Developer",
    "ERP Development": "ERP Developer",
    "Salesforce Development": "Salesforce Developer",
    "SAP Development": "SAP Developer",
    "ServiceNow Development": "ServiceNow Developer",
    "RPA and Business Process Automation": "RPA Developer",
    "Low-Code/No-Code Development": "Low-Code Developer",
    "UI/UX Design": "UI/UX Designer",
    "Embedded Systems and IoT": "Embedded Systems Engineer",
    "Blockchain Development": "Blockchain Developer",
    "Software Testing and QA": "Software QA Engineer",
    "Database Administration": "Database Administrator",
}


def _taxonomy_scores(rule_result: Dict[str, Any]) -> Dict[str, float]:
    evidence = rule_result.get("skillEvidence", [])
    by_name = {
        str(item.get("name", "")).casefold(): item
        for item in evidence
        if isinstance(item, dict)
    }
    scores = {}
    for domain, domain_skills in DOMAIN_SKILL_MAP.items():
        matched = [
            by_name[skill.casefold()]
            for skill in domain_skills
            if skill.casefold() in by_name
        ]
        if not matched:
            scores[domain] = 0.0
            continue
        minimum_skills = 4 if domain == "Full Stack Development" else 2
        if len(matched) < minimum_skills:
            scores[domain] = 0.0
            continue
        skill_score = len(matched) / len(set(domain_skills)) * 100
        project_matches = sum(
            1 for item in matched if item.get("project_association")
        )
        project_score = project_matches / len(matched) * 100
        score = 0.65 * skill_score + 0.35 * project_score
        if domain == "Microsoft Power Platform" and len(matched) >= 3:
            score = min(100.0, score + 12.0)
        if domain == "Full Stack Development":
            frontend = any(
                name in by_name and by_name[name].get("project_association")
                for name in ("html", "css", "javascript", "react", "angular", "vue.js")
            )
            backend = any(
                name in by_name and by_name[name].get("project_association")
                for name in ("node.js", "express.js", "django", "flask", "spring boot", "mongodb", "mysql")
            )
            if not (frontend and backend):
                score = 0.0
        scores[domain] = round(min(100.0, score), 2)
    return scores


def classify_universally(resume_text: str, rule_result: Dict[str, Any]) -> Dict[str, Any]:
    ml_scores = predict_domain_scores(resume_text)
    llm_payload = analyze_resume_with_llm(resume_text)
    result = dict(rule_result)
    rule_scores = dict(rule_result.get("domainScores", {}))
    project_skills = {
        str(item.get("name", "")).casefold()
        for item in rule_result.get("skillEvidence", [])
        if isinstance(item, dict) and item.get("project_association")
    }
    if "full stack development" in rule_scores:
        frontend_count = len(project_skills & {
            "html", "css", "javascript", "react", "angular", "vue.js",
        })
        backend_count = len(project_skills & {
            "node.js", "express.js", "django", "flask", "spring boot", "mongodb", "mysql",
        })
        if len(project_skills) < 4 or frontend_count == 0 or backend_count == 0:
            rule_scores["Full Stack Development"] = 0.0
    for domain, score in _taxonomy_scores(rule_result).items():
        rule_scores[domain] = max(float(rule_scores.get(domain, 0)), score)
    for domain in DOMAIN_TAXONOMY:
        rule_scores.setdefault(domain, 0.0)

    if not llm_payload:
        result.update({
            "technologyEcosystem": detect_ecosystem(result.get("skills", []), resume_text),
            "professionalRole": result.get("specialization", ""),
            "technologyRelationships": [],
            "proposedDomains": [],
            "classificationMethod": "rule-based-fallback",
            "llmUsage": {"enabled": False},
        })
        result["domainScores"] = rule_scores
        ranked = sorted(rule_scores.items(), key=lambda item: item[1], reverse=True)
        if ranked and ranked[0][1] >= 20 and (
            result.get("primaryDomain") == "Insufficient Evidence"
            or rule_scores.get(result.get("primaryDomain"), 0) < ranked[0][1]
        ):
            result["primaryDomain"] = ranked[0][0]
            result["secondaryDomain"] = next(
                (domain for domain, score in ranked[1:] if score >= 20),
                None,
            )
            result["confidenceScore"] = round(min(95, ranked[0][1] * 0.7), 1)
            result["specialization"] = FALLBACK_SPECIALIZATIONS.get(ranked[0][0], "Not identified")
            result["professionalRole"] = result["specialization"]
        supported_by_rules = {
            domain for domain, score in rule_scores.items() if score > 0
        }
        for domain, score in ml_scores.items():
            if domain in supported_by_rules:
                rule_scores[domain] = round(rule_scores[domain] * 0.85 + score * 0.15, 2)
        result["domainScores"] = rule_scores
        result["classificationMethod"] = (
            "rule-based+trained-ml" if ml_scores else "rule-based-fallback"
        )
        return result

    validated = validate_llm_analysis(llm_payload, resume_text)
    all_skills = list(result.get("skills", []))
    skill_items = list(result.get("skillEvidence", []))
    for item in validated["skills"]:
        if item["name"].casefold() not in {skill.casefold() for skill in all_skills}:
            all_skills.append(item["name"])
            skill_items.append({
                **item,
                "name": item["name"],
                "category": item["category"],
                "mentions": 1,
                "evidence_source": [item["source_type"]],
                "project_association": "project" in item["source_type"].lower(),
                "confirmed": True,
                "confidence": 80,
            })

    scores = dict(rule_scores)
    for domain, llm_score in validated["domain_scores"].items():
        baseline = float(scores.get(domain, 0))
        scores[domain] = round((baseline * 0.6) + (llm_score * 0.4), 2) if baseline else round(min(llm_score, 75.0), 2)
    evidence_supported_domains = set(validated["supported_domains"]) | {
        domain for domain, score in rule_scores.items() if score > 0
    }
    for domain, score in ml_scores.items():
        if domain in evidence_supported_domains:
            scores[domain] = round(scores.get(domain, 0) * 0.85 + score * 0.15, 2)

    # A primary LLM claim is accepted only when its domain has quoted, skill-linked evidence.
    llm_primary = canonical_domain(validated["primary_domain"])
    if llm_primary in validated["supported_domains"] and scores.get(llm_primary, 0) >= 20:
        primary = llm_primary
    elif rule_result.get("primaryDomain") != "Insufficient Evidence":
        primary = rule_result.get("primaryDomain", "Insufficient Evidence")
    else:
        supported_ranked = [
            (domain, score) for domain, score in scores.items()
            if domain in validated["supported_domains"] and score >= 20
        ]
        primary = max(supported_ranked, key=lambda item: item[1])[0] if supported_ranked else "Insufficient Evidence"
    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)

    secondary = None
    llm_secondary = canonical_domain(validated["secondary_domain"])
    if llm_secondary in validated["supported_domains"] and llm_secondary != primary and scores.get(llm_secondary, 0) >= 20:
        secondary = llm_secondary
    else:
        candidates = [domain for domain, score in ranked if domain != primary and score >= 20]
        secondary = candidates[0] if candidates else None

    primary_evidence = [item for item in validated["evidence"] if item["domain"] == primary]
    matched_skills = {
        skill.casefold()
        for item in primary_evidence
        for skill in item["supporting_skills"]
    }
    coverage = len(matched_skills) / max(1, len(validated["skills"]))
    calibrated_confidence = round(min(
        95,
        max(0, float(rule_result.get("confidenceScore", 0)) * 0.55 + coverage * 100 * 0.45),
    ), 1)

    categories = dict(rule_result.get("skillCategories", {}))
    for category, skills in validated["skill_categories"].items():
        categories.setdefault(category, [])
        categories[category].extend(
            skill for skill in skills
            if skill.casefold() not in {existing.casefold() for existing in categories[category]}
        )
    if validated["skills"]:
        known_categories = group_known_skills([item["name"] for item in validated["skills"]])
        for category, skills in known_categories.items():
            categories.setdefault(category, [])
            categories[category].extend(
                skill for skill in skills
                if skill.casefold() not in {existing.casefold() for existing in categories[category]}
            )

    result.update({
        "skills": all_skills,
        "normalizedSkills": all_skills,
        "extractedSkills": skill_items,
        "skillEvidence": skill_items,
        "skillCategories": categories,
        "primaryDomain": primary,
        "secondaryDomain": secondary,
        "specialization": validated["specialization"] if primary == llm_primary and validated["specialization"] else rule_result.get("specialization", ""),
        "professionalRole": validated["professional_role"] if primary == llm_primary else rule_result.get("specialization", ""),
        "technologyEcosystem": (
            validated["technology_ecosystem"]
            if validated["technology_ecosystem"].casefold() in resume_text.casefold()
            or validated["technology_ecosystem"] == detect_ecosystem(all_skills, resume_text)
            else detect_ecosystem(all_skills, resume_text)
        ),
        "technologyRelationships": validated["technology_relationships"] or primary_evidence,
        "domainScores": scores,
        "confidenceScore": calibrated_confidence,
        "confidence": calibrated_confidence,
        "evidence": [
            f"{item['domain']}: {item['reason']} Evidence: {item['quote']}"
            for item in validated["evidence"]
        ] or rule_result.get("evidence", []),
        "recommendations": {
            **(rule_result.get("recommendations") or {}),
            "learning": list(dict.fromkeys(
                (rule_result.get("recommendations") or {}).get("learning", [])
                + validated["recommendations"]
            )),
            "domains": [domain for domain, score in ranked[:5] if score >= 20],
        },
        "proposedDomains": validated["proposed_domains"],
        "modelVersion": "hybrid-llm-rule-v1",
        "classificationMethod": (
            "validated-llm+rule-based+trained-ml"
            if ml_scores
            else "validated-llm+rule-based"
        ),
        "llmUsage": {"enabled": True},
    })
    return result
