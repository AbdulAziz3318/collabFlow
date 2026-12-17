import logging
import re
import math
import hmac
import os
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from universal_domain_classifier import classify_universally
from technology_ontology import SKILL_ALIASES as ONTOLOGY_SKILL_ALIASES
from technology_ontology import SKILL_CATEGORIES as ONTOLOGY_SKILL_CATEGORIES
from llm_resume_analyzer import validate_skill_with_llm

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("collabflow-ai")

app = FastAPI(
    title="CollabFlow AI Service",
    description="AI-powered resume analysis and task allocation",
    version="2.0.0",
)


@app.on_event("startup")
async def validate_ai_service_configuration():
    is_test = os.getenv("PYTHON_ENV", "").strip().lower() == "test"
    require_auth = not is_test or os.getenv("AI_SERVICE_REQUIRE_AUTH", "true").strip().lower() not in {"0", "false", "no"}
    if require_auth and not os.getenv("AI_SERVICE_API_KEY", "").strip():
        raise RuntimeError(
            "AI_SERVICE_API_KEY is required for protected AI endpoints."
        )

_request_rate_lock = threading.Lock()
_request_rate_windows: Dict[str, List[float]] = {}


@app.middleware("http")
async def protect_analysis_endpoints(request: Request, call_next):
    protected_paths = {
        "/analyze-resume",
        "/classify-resume",
        "/validate-skill",
        "/resume/reanalyze",
        "/resume/recommendations",
    }
    if request.url.path not in protected_paths:
        return await call_next(request)

    expected_key = os.getenv("AI_SERVICE_API_KEY", "").strip()
    is_test = os.getenv("PYTHON_ENV", "").strip().lower() == "test"
    require_auth = not is_test or os.getenv("AI_SERVICE_REQUIRE_AUTH", "true").strip().lower() not in {"0", "false", "no"}

    if require_auth:
        if not expected_key:
            return JSONResponse(
                status_code=503,
                content={"detail": "AI service authentication is not configured."},
            )
        supplied_key = request.headers.get("x-ai-service-key", "")
        if not supplied_key or not hmac.compare_digest(supplied_key, expected_key):
            return JSONResponse(status_code=401, content={"detail": "Invalid AI service credentials."})

    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    with _request_rate_lock:
        window = [stamp for stamp in _request_rate_windows.get(client_ip, []) if now - stamp < 60]
        if len(window) >= int(os.getenv("AI_SERVICE_MAX_REQUESTS_PER_MINUTE", "60")):
            return JSONResponse(status_code=429, content={"detail": "Analysis rate limit exceeded."})
        window.append(now)
        _request_rate_windows[client_ip] = window

    return await call_next(request)


class ResumeRequest(BaseModel):
    resume_text: str = Field(..., min_length=1)
    experience_years: Optional[float] = None


class RecommendationRequest(BaseModel):
    resume_text: str = Field(..., min_length=1)
    task_title: str = ""
    task_description: str = ""
    required_skills: List[str] = Field(default_factory=list)


class SkillValidationRequest(BaseModel):
    skill_name: str = Field(..., min_length=2, max_length=160)
    description: str = Field(default="", max_length=2000)
    proposed_domains: List[str] = Field(default_factory=list)


DOMAIN_MAP: Dict[str, Dict[str, Any]] = {
    "Frontend Development": {
        "skills": {"HTML": 1.0, "CSS": 1.0, "JavaScript": 1.2, "TypeScript": 1.1, "React": 1.3, "Angular": 1.2, "Vue.js": 1.2, "Bootstrap": 0.7, "Tailwind CSS": 0.8, "Next.js": 1.0, "UI Development": 1.0, "Responsive Design": 1.0},
        "specializations": ["Frontend Developer", "React Developer", "UI Developer"],
    },
    "Backend Development": {
        "skills": {"Python": 0.8, "Java": 1.2, "Node.js": 1.2, "Express.js": 1.2, "Spring Boot": 1.2, "Django": 1.1, "Flask": 1.0, "PHP": 1.0, "REST API": 1.3, "GraphQL": 1.0, "SQL": 0.9, "MongoDB": 1.0, "PostgreSQL": 1.0, "Redis": 0.8},
        "specializations": ["Backend Developer", "API Developer", "Java Developer", "Python Developer"],
    },
    "Full Stack Development": {
        "skills": {"HTML": 0.7, "CSS": 0.7, "JavaScript": 1.0, "React": 1.1, "Angular": 1.0, "Node.js": 1.2, "Express.js": 1.2, "Python": 0.7, "Django": 1.0, "MongoDB": 1.0, "MySQL": 1.0, "REST API": 1.1},
        "specializations": ["Full Stack Developer", "MERN Stack Developer", "MEAN Stack Developer"],
    },
    "AI and Machine Learning": {
        "skills": {"Python": 0.9, "NumPy": 1.0, "Pandas": 0.9, "Scikit-learn": 1.3, "TensorFlow": 1.3, "PyTorch": 1.3, "Keras": 1.2, "Machine Learning": 1.4, "Deep Learning": 1.4, "NLP": 1.3, "Computer Vision": 1.3, "Neural Networks": 1.2, "Generative AI": 1.3, "Large Language Models": 1.3, "OpenCV": 1.2},
        "specializations": ["AI Engineer", "Machine Learning Engineer", "Deep Learning Engineer", "NLP Engineer", "Computer Vision Engineer", "Generative AI Engineer"],
    },
    "Data Science and Analytics": {
        "skills": {"Python": 0.8, "SQL": 0.9, "Pandas": 1.1, "NumPy": 1.0, "Matplotlib": 0.9, "Seaborn": 0.9, "Tableau": 1.2, "Power BI": 1.2, "Excel": 0.8, "Statistics": 1.3, "Data Visualization": 1.2, "Data Analysis": 1.3},
        "specializations": ["Data Analyst", "Data Scientist", "Business Intelligence Analyst"],
    },
    "Cloud Computing and DevOps": {
        "skills": {"AWS": 1.3, "Microsoft Azure": 1.3, "Google Cloud": 1.3, "Docker": 1.2, "Kubernetes": 1.3, "Jenkins": 1.1, "Git": 0.7, "GitHub Actions": 1.1, "CI/CD": 1.3, "Linux": 0.9, "Terraform": 1.3, "Ansible": 1.2},
        "specializations": ["Cloud Engineer", "DevOps Engineer", "Cloud Architect"],
    },
    "Cybersecurity": {
        "skills": {"Network Security": 1.4, "Linux": 0.7, "Cryptography": 1.3, "Ethical Hacking": 1.4, "Penetration Testing": 1.4, "Vulnerability Assessment": 1.4, "SIEM": 1.3, "Security Operations": 1.3},
        "specializations": ["Cybersecurity Analyst", "Security Engineer"],
    },
    "Mobile Application Development": {
        "skills": {"Flutter": 1.4, "Dart": 1.3, "Kotlin": 1.3, "Swift": 1.3, "React Native": 1.3, "Android Studio": 1.2, "Firebase": 0.9},
        "specializations": ["Android Developer", "iOS Developer", "Mobile App Developer"],
    },
}

SKILL_ALIASES = {
    **ONTOLOGY_SKILL_ALIASES,
    "js": "JavaScript", "reactjs": "React", "python3": "Python", "node": "Node.js",
    "express": "Express.js", "ml": "Machine Learning", "dl": "Deep Learning",
    "nlp": "NLP", "natural language processing": "NLP",
    "structured query language": "SQL", "vue": "Vue.js", "tf": "TensorFlow",
    "pytorch": "PyTorch", "sklearn": "Scikit-learn", "scikit learn": "Scikit-learn",
    "powerbi": "Power BI", "github actions": "GitHub Actions", "ci cd": "CI/CD",
}

ALL_SKILLS = sorted(
    {skill for config in DOMAIN_MAP.values() for skill in config["skills"]}
    | {skill for skills in ONTOLOGY_SKILL_CATEGORIES.values() for skill in skills}
)
for alias_target in SKILL_ALIASES.values():
    if alias_target not in ALL_SKILLS:
        ALL_SKILLS.append(alias_target)


def section_text(text: str) -> Dict[str, str]:
    heading_aliases = {
        "technical skills": "skills",
        "skills": "skills",
        "professional experience": "experience",
        "work experience": "experience",
        "experience": "experience",
        "project experience": "projects",
        "projects": "projects",
        "project": "projects",
        "selected projects": "projects",
        "personal projects": "projects",
        "academic projects": "projects",
        "education": "education",
        "certifications": "certifications",
        "certification": "certifications",
        "responsibilities": "responsibilities",
        "roles and responsibilities": "responsibilities",
        "professional responsibilities": "responsibilities",
    }
    section_names = set(heading_aliases.values())
    collected = {name: [] for name in section_names}
    current_section = None
    for line in text.splitlines():
        heading = line.strip().rstrip(":").rstrip("-").strip().casefold()
        if heading in heading_aliases:
            current_section = heading_aliases[heading]
            continue
        inline_match = re.match(
            r"^\s*(Technical Skills|Skills|Professional Experience|Work Experience|Experience|Project Experience|Projects|Education|Certifications|Responsibilities)\s*[:\-]\s*(.+)$",
            line,
            re.I,
        )
        if inline_match:
            current_section = heading_aliases[inline_match.group(1).casefold()]
            collected[current_section].append(inline_match.group(2).strip())
        elif current_section:
            collected[current_section].append(line.strip())

    return {
        name: "\n".join(lines).strip()
        for name, lines in collected.items()
    }


def normalize_skill_aliases(text: str) -> str:
    result = text
    for alias, canonical in sorted(SKILL_ALIASES.items(), key=lambda item: len(item[0]), reverse=True):
        flags = 0 if alias in {"ml", "dl"} else re.I
        canonical_suffix = canonical[len(alias):]
        suffix_guard = r"(?!\." + re.escape(canonical_suffix[1:]) + r")" if canonical_suffix.startswith(".") else ""
        prefix_guard = r"(?<![\w.])" if alias == "js" else r"(?<!\w)"
        alias_pattern = alias.upper() if alias in {"ml", "dl"} else alias
        result = re.sub(
            prefix_guard + re.escape(alias_pattern) + suffix_guard + r"(?!\w)",
            canonical,
            result,
            flags=flags,
        )
    result = re.sub(r"\bPython\s*3\b", "Python", result, flags=re.I)
    result = re.sub(r"\bReact\s*JS\b", "React", result, flags=re.I)
    result = re.sub(r"\bNode(?:\.js)?\b", "Node.js", result, flags=re.I)
    return result


def extract_skills(text: str) -> tuple[List[Dict[str, Any]], Dict[str, List[str]], Dict[str, str]]:
    sections = section_text(text)
    normalized_text = normalize_skill_aliases(text)
    evidence: Dict[str, Dict[str, Any]] = {}
    lower = normalized_text.lower()

    for skill in ALL_SKILLS:
        pattern = r"(?<![\w#+])" + re.escape(skill.lower()) + r"(?![\w#+])"
        matches = list(re.finditer(pattern, lower))
        if not matches:
            continue
        sources = []
        project_association = False
        for name, section in sections.items():
            if section and re.search(pattern, normalize_skill_aliases(section).lower()):
                sources.append(name)
                if name == "projects":
                    project_association = True
        evidence[skill] = {
            "name": skill,
            "category": "other",
            "categories": [],
            "mentions": len(matches),
            "evidence_source": sorted(set(sources)) or ["full_resume"],
            "project_association": project_association,
            "confirmed": True,
            "inferred": False,
            "confidence": min(100, 50 + min(len(matches), 4) * 8 + (12 if sources else 0) + (12 if project_association else 0)),
        }

    categories: Dict[str, List[str]] = {name: [] for name in ONTOLOGY_SKILL_CATEGORIES}
    categories["other"] = []
    for skill in evidence:
        assigned = [
            category
            for category, known_skills in ONTOLOGY_SKILL_CATEGORIES.items()
            if any(skill.casefold() == known.casefold() for known in known_skills)
        ]
        if not assigned:
            assigned = ["other"]
        evidence[skill]["category"] = assigned[0]
        evidence[skill]["categories"] = assigned
        for key in assigned:
            if skill not in categories[key]:
                categories[key].append(skill)

    return list(evidence.values()), categories, sections


def component_score(domain: str, evidence: Dict[str, Dict[str, Any]], sections: Dict[str, str]) -> Dict[str, float]:
    config = DOMAIN_MAP[domain]
    skill_score = 0.0
    project_score = 0.0
    experience_score = 0.0
    max_skill_score = sum(config["skills"].values())

    project_text = sections.get("projects", "")
    experience_text = sections.get("experience", "") + " " + sections.get("responsibilities", "")

    for skill, item in evidence.items():
        weight = config["skills"].get(skill)
        if not weight:
            continue
        source_count = min(item["mentions"], 3)
        skill_score += weight * (1.0 + (0.25 * (source_count - 1)))
        if item["project_association"] and skill.lower() in normalize_skill_aliases(project_text).lower():
            project_score += weight * (1.0 + min(item["mentions"], 3) * 0.15)
        if skill.lower() in normalize_skill_aliases(experience_text).lower():
            experience_score += weight

    skill_score = min(100.0, skill_score / max(1.0, max_skill_score) * 100.0)
    project_score = min(100.0, project_score / max(1.0, max_skill_score) * 100.0)
    experience_score = min(100.0, experience_score / max(1.0, max_skill_score) * 100.0)
    return {"skill": round(skill_score, 2), "project": round(project_score, 2), "experience": round(experience_score, 2)}


def analyze_projects(project_text: str, skills: List[Dict[str, Any]], primary_domain: str) -> List[Dict[str, Any]]:
    projects = []
    for block in re.split(r"\n\s*\n", project_text):
        lines = [line.strip(" \t-*") for line in block.splitlines() if line.strip(" \t-*")]
        if not lines:
            continue
        if len(lines) > 1:
            title = lines[0][:160]
            description_lines = lines[1:]
        else:
            title = "Resume project"
            description_lines = lines
        project_content = "\n".join(lines)
        technologies = [
            item["name"]
            for item in skills
            if item.get("project_association")
            and item["name"].casefold() in project_content.casefold()
        ]
        projects.append({
            "title": title,
            "description": "\n".join(description_lines)[:2000],
            "technologies": technologies,
            "associated_domain": primary_domain if technologies else "Not identified",
            "responsibilities": description_lines[:12],
            "evidence_quote": project_content[:2400],
        })
    return projects[:20]


def classify(text: str) -> Dict[str, Any]:
    if not text or not text.strip():
        raise HTTPException(status_code=400, detail="Resume text cannot be empty.")
    normalized_text = normalize_skill_aliases(text).lower()
    evidence_list, categories, sections = extract_skills(text)
    evidence = {item["name"]: item for item in evidence_list}

    domain_scores: Dict[str, float] = {}
    components: Dict[str, Dict[str, float]] = {}
    for domain in DOMAIN_MAP:
        components[domain] = component_score(domain, evidence, sections)
        c = components[domain]
        final = 0.50 * c["skill"] + 0.35 * c["project"] + 0.15 * c["experience"]
        if domain == "Full Stack Development":
            frontend = any(
                evidence.get(skill, {}).get("project_association")
                for skill in ("HTML", "CSS", "JavaScript", "React", "Angular", "Vue.js")
            )
            backend = any(
                evidence.get(skill, {}).get("project_association")
                for skill in ("Node.js", "Express.js", "Django", "Flask", "MongoDB", "MySQL")
            )
            if not (frontend and backend):
                final *= 0.25
        domain_scores[domain] = round(final, 2)

    ranked = sorted(domain_scores.items(), key=lambda item: item[1], reverse=True)
    primary = ranked[0][0] if ranked and ranked[0][1] >= 12 else "Insufficient Evidence"
    secondary = None
    if primary != "Insufficient Evidence" and len(ranked) > 1:
        gap = ranked[0][1] - ranked[1][1]
        if ranked[1][1] >= 20 and gap <= 25:
            secondary = ranked[1][0]

    specialization = "Not identified"
    if primary != "Insufficient Evidence":
        if primary == "AI and Machine Learning":
            if evidence.get("NLP") or evidence.get("Natural Language Processing"):
                specialization = "NLP Engineer"
            elif evidence.get("Computer Vision") or evidence.get("OpenCV"):
                specialization = "Computer Vision Engineer"
            elif evidence.get("Generative AI") or evidence.get("Large Language Models"):
                specialization = "Generative AI Engineer"
            elif evidence.get("Deep Learning") or evidence.get("TensorFlow") or evidence.get("PyTorch"):
                specialization = "Deep Learning Engineer"
            else:
                specialization = "Machine Learning Engineer"
        elif primary == "Full Stack Development":
            if evidence.get("React") and evidence.get("Node.js"):
                specialization = "MERN Stack Developer"
            elif evidence.get("Angular") and evidence.get("Express.js"):
                specialization = "MEAN Stack Developer"
            else:
                specialization = "Full Stack Developer"
        else:
            specialization = DOMAIN_MAP[primary]["specializations"][0]

    confidence = 0
    if primary != "Insufficient Evidence":
        top = domain_scores[primary]
        evidence_count = sum(1 for item in evidence_list if item["category"] in {
            "frontend", "backend", "database", "ai_ml", "data", "cloud_devops", "cybersecurity", "mobile"
        })
        confidence = round(min(95, max(20, top * 0.65 + evidence_count * 4)), 1)

    evidence_text = []
    for skill in evidence_list:
        if skill["confidence"] >= 55:
            evidence_text.append(f"{skill['name']} ({', '.join(skill['evidence_source'])})")

    normalized_skills = [item["name"] for item in evidence_list]
    missing = []
    learning = {
        "Frontend Development": ["Advanced React", "TypeScript", "Next.js", "Responsive Design"],
        "Backend Development": ["REST API development", "Database optimization", "Authentication", "System Design"],
        "AI and Machine Learning": ["Statistics", "Scikit-learn", "Deep Learning", "Model Evaluation"],
        "Data Science and Analytics": ["SQL", "Data Visualization", "Statistics", "Pandas"],
        "Cloud Computing and DevOps": ["AWS", "Docker", "Kubernetes", "CI/CD"],
        "Cybersecurity": ["Network Security", "Penetration Testing", "SIEM", "Vulnerability Assessment"],
        "Mobile Application Development": ["Flutter", "Firebase", "Mobile UI/UX", "App Testing"],
        "Full Stack Development": ["System Design", "REST APIs", "Testing", "Authentication"],
    }
    if primary in learning:
        missing = [skill for skill in learning[primary] if skill.lower() not in normalized_text.lower()]

    experience_matches = re.findall(r"(\d+(?:\.\d+)?)\s*\+?\s*years?\s+(?:of\s+)?experience", text, re.I)
    experience_years = max([float(year) for year in experience_matches], default=0)

    return {
        "message": "Resume analysis completed",
        "skills": normalized_skills,
        "extractedSkills": evidence_list,
        "normalizedSkills": normalized_skills,
        "skillCategories": categories,
        "skillEvidence": evidence_list,
        "projectAnalysis": {
            "projects": analyze_projects(sections.get("projects", ""), evidence_list, primary),
            "projectText": sections.get("projects", "")[:4000],
            "experienceText": sections.get("experience", "")[:4000],
            "responsibilityText": sections.get("responsibilities", "")[:4000],
        },
        "primaryDomain": primary,
        "secondaryDomain": secondary,
        "specialization": specialization,
        "domainScores": domain_scores,
        "confidenceScore": confidence,
        "confidence": confidence,
        "evidence": evidence_text,
        "recommendations": {
            "learning": missing,
            "domains": [domain for domain, score in ranked[:3] if score >= 20],
        },
        "experience_years": experience_years,
        "modelVersion": "rule-hybrid-v2",
        "analyzedAt": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/")
def home():
    return {"message": "Welcome to CollabFlow AI Service", "status": "Running"}


@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "CollabFlow AI Service"}


@app.post("/analyze-resume")
@app.post("/classify-resume")
def analyze_resume(request: ResumeRequest):
    try:
        rule_result = classify(request.resume_text)
        return classify_universally(request.resume_text, rule_result)
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Resume analysis failed")
        raise HTTPException(status_code=500, detail="Unable to analyze resume.") from error


@app.get("/resume/domain-analysis")
def domain_analysis_placeholder():
    raise HTTPException(status_code=401, detail="Use the authenticated Express backend for private resume data.")


@app.get("/resume/skills-analysis")
def skills_analysis_placeholder():
    raise HTTPException(status_code=401, detail="Use the authenticated Express backend for private resume data.")


@app.get("/resume/recommendations")
def recommendations_placeholder():
    raise HTTPException(status_code=401, detail="Use the authenticated Express backend for private resume data.")


@app.post("/resume/recommendations")
def recommend_tasks(request: RecommendationRequest):
    analysis = classify(request.resume_text)
    candidate_skills = {skill.lower() for skill in analysis["skills"]}
    task_text = " ".join([
        request.task_title,
        request.task_description,
        " ".join(request.required_skills),
    ])
    task_skills = {
        skill.lower()
        for skill in ALL_SKILLS
        if re.search(r"(?<!\w)" + re.escape(skill.lower()) + r"(?!\w)", task_text.lower())
    }
    if not task_skills:
        task_skills = set(re.findall(r"[a-z][a-z0-9+#.-]{2,}", task_text.lower()))
    candidate_vector = candidate_skills | set(word.lower() for word in re.findall(r"[a-z][a-z0-9+#.-]{2,}", analysis["specialization"].lower()))
    required = set(skill.lower() for skill in request.required_skills)
    dot = len(candidate_vector & task_skills)
    denominator = math.sqrt(len(candidate_vector) * len(task_skills)) if candidate_vector and task_skills else 0
    cosine = dot / denominator if denominator else 0
    required_match = len(required & candidate_skills) / len(required) if required else 1
    compatibility = round(min(100, (cosine * 70 + required_match * 30)), 1)
    return {
        "compatibilityScore": compatibility,
        "primaryDomain": analysis["primaryDomain"],
        "specialization": analysis["specialization"],
        "matchedSkills": sorted(candidate_skills & task_skills),
        "missingSkills": sorted(required - candidate_skills),
    }


@app.post("/resume/reanalyze")
def reanalyze(request: ResumeRequest):
    rule_result = classify(request.resume_text)
    return classify_universally(request.resume_text, rule_result)


@app.post("/validate-skill")
def validate_skill(request: SkillValidationRequest):
    result = validate_skill_with_llm(
        request.skill_name,
        request.description,
        request.proposed_domains,
    )
    if result is None:
        return {
            "isValid": None,
            "confidenceScore": 0,
            "suggestedCanonicalName": "",
            "suggestedDomains": [],
            "duplicateDetected": False,
            "reasoning": "Reliable AI validation is unavailable; administrator review is required.",
            "validatedAt": datetime.now(timezone.utc).isoformat(),
            "modelVersion": "",
            "validationAvailable": False,
        }

    result["validatedAt"] = datetime.now(timezone.utc).isoformat()
    result["validationAvailable"] = True
    return result
