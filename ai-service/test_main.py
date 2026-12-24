import asyncio
import io
import json
import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.responses import JSONResponse
from main import classify, extract_skills, normalize_skill_aliases, protect_analysis_endpoints
from domain_validator import validate_llm_analysis
from llm_resume_analyzer import analyze_resume_with_llm, validate_skill_with_llm
from optional_text_classifier import predict_domain_scores
from resume_evidence_analyzer import build_llm_resume_context
from technology_ontology import DOMAIN_TAXONOMY
from universal_domain_classifier import classify_universally


class ResumeClassificationTests(unittest.TestCase):
    def test_frontend(self):
        result = classify("HTML CSS JavaScript React")
        self.assertEqual(result["primaryDomain"], "Frontend Development")

    def test_full_stack(self):
        resume = (
            "Projects:\nTask board application\n"
            "Developed the React frontend and Node.js API with Express.js and MongoDB."
        )
        result = classify(resume)
        self.assertEqual(result["primaryDomain"], "Full Stack Development")
        self.assertEqual(result["projectAnalysis"]["projects"][0]["title"], "Task board application")
        self.assertEqual(
            set(result["projectAnalysis"]["projects"][0]["technologies"]),
            {"React", "Node.js", "Express.js", "MongoDB"},
        )

    def test_multiple_project_sections_are_kept_separate(self):
        result = classify(
            "Projects:\n"
            "Inventory Portal\nBuilt a React interface.\n\n"
            "Analytics Dashboard\nCreated reports using Power BI and SQL."
        )
        self.assertEqual(len(result["projectAnalysis"]["projects"]), 2)

    def test_ai_ml(self):
        result = classify("Python TensorFlow PyTorch Scikit-learn NLP project")
        self.assertEqual(result["primaryDomain"], "AI and Machine Learning")

    def test_data_science(self):
        result = classify("Python Pandas SQL Power BI analytics project")
        self.assertEqual(result["primaryDomain"], "Data Science and Analytics")

    def test_insufficient_evidence(self):
        result = classify("generic software communication")
        self.assertEqual(result["primaryDomain"], "Insufficient Evidence")

    def test_duplicate_skills_not_inflated(self):
        one = classify("React JavaScript")
        repeated = classify("React React React JavaScript JavaScript")
        self.assertLessEqual(
            repeated["domainScores"]["Frontend Development"],
            one["domainScores"]["Frontend Development"] * 2,
        )

    def test_alias_normalization_preserves_js_extensions_and_uppercase_ml(self):
        normalized = normalize_skill_aliases(
            "ReactJS, Node.js, Express.js, Python3, JS and ML."
        )
        self.assertIn("React", normalized)
        self.assertIn("Node.js", normalized)
        self.assertIn("Express.js", normalized)
        self.assertIn("JavaScript", normalized)
        self.assertIn("Machine Learning", normalized)
        self.assertNotIn("Express.JavaScript", normalized)

    def test_expanded_catalog_normalizes_and_categorizes_enterprise_skills(self):
        text = (
            "Skills:\nPower Apps, Power Automate, Power BI, Dynamics 365, "
            "Power Apps Component Framework\n"
            "Projects:\nBuilt a Power Platform solution with Power Apps and Dataverse."
        )
        extracted, categories, _sections = extract_skills(text)
        names = {skill["name"] for skill in extracted}
        self.assertIn("PCF", names)
        self.assertIn("Power Apps", names)
        self.assertIn("Power Automate", names)
        self.assertIn("Dynamics 365", names)
        self.assertIn("microsoft_power_platform", categories)
        self.assertIn("crm_erp", categories)
        self.assertTrue(next(item for item in extracted if item["name"] == "Power Apps")["project_association"])

    def test_taxonomy_fallback_classifies_power_platform_without_llm(self):
        resume = (
            "Skills:\nPower Apps, Power Automate, Power BI, Dynamics 365, Dataverse, PCF\n"
            "Projects:\nCreated a Dynamics 365 portal using Power Apps, Power Automate, "
            "Power BI, Dataverse and PCF."
        )
        with patch("universal_domain_classifier.analyze_resume_with_llm", return_value=None):
            result = classify_universally(resume, classify(resume))
        self.assertEqual(result["primaryDomain"], "Microsoft Power Platform")
        self.assertEqual(result["professionalRole"], "Power Platform Developer")
        self.assertGreater(result["confidenceScore"], 0)

    def test_enterprise_taxonomy_covers_requested_domains(self):
        self.assertEqual(len(DOMAIN_TAXONOMY), 25)
        self.assertIn("Microsoft Power Platform", DOMAIN_TAXONOMY)
        self.assertIn("SAP Development", DOMAIN_TAXONOMY)

    @patch.dict(os.environ, {"ML_MODEL_PATH": ""})
    def test_optional_ml_classifier_is_inactive_without_model(self):
        self.assertEqual(predict_domain_scores("React Node.js"), {})

    def test_context_redacts_contact_details_without_dropping_role(self):
        context = build_llm_resume_context(
            "Taylor Candidate\nSenior Power Platform Developer\n"
            "Email: taylor@example.com Phone: +1 (555) 123-4567\n"
            "Built an app with Power Apps and Dataverse."
        )
        self.assertNotIn("taylor@example.com", context)
        self.assertNotIn("555", context)
        self.assertIn("Senior Power Platform Developer", context)
        self.assertIn("Power Apps", context)

    def test_validator_discards_unmentioned_skills_and_unsupported_quotes(self):
        resume = "Built a Power Apps solution using Dataverse."
        validated = validate_llm_analysis(
            {
                "skills": [
                    {"name": "Power Apps", "category": "low_code", "source_type": "project", "evidence_quote": "Power Apps solution"},
                    {"name": "Salesforce", "category": "crm", "source_type": "project", "evidence_quote": "Salesforce"},
                ],
                "skill_categories": {"low_code": ["Power Apps", "Salesforce"]},
                "primary_domain": "Microsoft Power Platform",
                "secondary_domain": "",
                "specialization": "Power Platform Developer",
                "professional_role": "Developer",
                "technology_ecosystem": "Microsoft",
                "technology_relationships": [],
                "domain_scores": {"Microsoft Power Platform": 90, "Salesforce Development": 95},
                "evidence": [
                    {"domain": "Microsoft Power Platform", "supporting_skills": ["Power Apps"], "quote": "Built a Power Apps solution", "reason": "Direct project evidence."},
                    {"domain": "Salesforce Development", "supporting_skills": ["Salesforce"], "quote": "Salesforce administrator", "reason": "Not present."},
                ],
                "recommendations": [],
                "proposed_domains": [],
            },
            resume,
        )
        self.assertEqual([skill["name"] for skill in validated["skills"]], ["Power Apps"])
        self.assertEqual(validated["domain_scores"], {"Microsoft Power Platform": 90.0})
        self.assertEqual(len(validated["evidence"]), 1)

    @patch("universal_domain_classifier.analyze_resume_with_llm")
    def test_llm_classification_uses_validated_enterprise_evidence(self, analyze):
        resume = "Built solutions with Power Apps, Power Automate and Dataverse for Dynamics 365."
        analyze.return_value = {
            "skills": [
                {"name": "Power Apps", "category": "low_code", "source_type": "project", "evidence_quote": "Power Apps"},
                {"name": "Power Automate", "category": "automation", "source_type": "project", "evidence_quote": "Power Automate"},
                {"name": "Dataverse", "category": "database", "source_type": "project", "evidence_quote": "Dataverse"},
            ],
            "skill_categories": {"low_code": ["Power Apps"], "automation": ["Power Automate"]},
            "primary_domain": "Microsoft Power Platform & Dynamics 365 Development",
            "secondary_domain": "Enterprise Application Development",
            "specialization": "CRM and Business Process Automation",
            "professional_role": "Power Platform Developer",
            "technology_ecosystem": "Microsoft Business Applications",
            "technology_relationships": [
                {"name": "Power Platform", "technologies": ["Power Apps", "Power Automate", "Dataverse"], "quote": "Power Apps, Power Automate and Dataverse", "reason": "Related Microsoft platform services."}
            ],
            "domain_scores": {
                "Microsoft Power Platform & Dynamics 365 Development": 92,
                "Enterprise Application Development": 76,
            },
            "evidence": [
                {"domain": "Microsoft Power Platform", "supporting_skills": ["Power Apps", "Power Automate", "Dataverse"], "quote": "Built solutions with Power Apps, Power Automate and Dataverse", "reason": "Several related platform technologies are demonstrated together."},
                {"domain": "Enterprise Application Development", "supporting_skills": ["Dataverse"], "quote": "for Dynamics 365", "reason": "Business application platform context."},
            ],
            "recommendations": ["Explore Dataverse development"],
            "proposed_domains": [],
        }
        result = classify_universally(resume, classify(resume))
        self.assertEqual(result["primaryDomain"], "Microsoft Power Platform")
        self.assertEqual(result["professionalRole"], "Power Platform Developer")
        self.assertIn("Power Automate", result["skills"])
        self.assertEqual(len(result["technologyRelationships"]), 1)

    def test_llm_failure_keeps_rule_classifier(self):
        with patch("universal_domain_classifier.analyze_resume_with_llm", return_value=None):
            result = classify_universally("HTML CSS JavaScript React", classify("HTML CSS JavaScript React"))
        self.assertEqual(result["primaryDomain"], "Frontend Development")
        self.assertEqual(result["classificationMethod"], "rule-based-fallback")

    @patch.dict(os.environ, {
        "LLM_API_KEY": "test-key",
        "LLM_BASE_URL": "https://llm.example/v1",
        "LLM_MODEL": "test-model",
    })
    @patch("llm_resume_analyzer.urlopen")
    def test_llm_adapter_sends_redacted_context_and_validates_json(self, urlopen):
        response_body = {
            "choices": [{
                "message": {
                    "content": json.dumps({
                        "skills": [],
                        "skill_categories": {},
                        "primary_domain": "",
                        "secondary_domain": "",
                        "specialization": "",
                        "professional_role": "",
                        "technology_ecosystem": "",
                        "technology_relationships": [],
                        "domain_scores": {},
                        "evidence": [],
                        "recommendations": [],
                        "proposed_domains": [],
                    })
                }
            }],
            "usage": {"prompt_tokens": 25, "completion_tokens": 10},
        }
        urlopen.return_value = io.BytesIO(json.dumps(response_body).encode("utf-8"))
        result = analyze_resume_with_llm(
            "Alex Morgan\nEmail: alex.morgan@example.test\nBuilt a Power Apps solution."
        )
        self.assertEqual(result["skills"], [])
        sent_request = urlopen.call_args.args[0]
        self.assertEqual(sent_request.get_header("Authorization"), "Bearer test-key")
        self.assertNotIn(b"alex.morgan@example.test", sent_request.data)

    def test_analysis_service_key_is_enforced_when_configured(self):
        request = SimpleNamespace(
            url=SimpleNamespace(path="/analyze-resume"),
            headers={},
            client=SimpleNamespace(host="test-client"),
        )

        async def next_handler(received_request):
            return JSONResponse(status_code=200, content={"path": received_request.url.path})

        with patch.dict(os.environ, {"AI_SERVICE_API_KEY": "test-secret"}):
            denied = asyncio.run(protect_analysis_endpoints(request, next_handler))
            request.headers = {"x-ai-service-key": "test-secret"}
            allowed = asyncio.run(protect_analysis_endpoints(request, next_handler))

        self.assertEqual(denied.status_code, 401)
        self.assertEqual(allowed.status_code, 200)

    def test_skill_validation_requires_correct_service_key(self):
        async def next_handler(received_request):
            return JSONResponse(status_code=200, content={"ok": True})

        request = SimpleNamespace(
            url=SimpleNamespace(path="/validate-skill"),
            headers={},
            client=SimpleNamespace(host="test-client"),
        )

        with patch.dict(os.environ, {
            "AI_SERVICE_API_KEY": "test-secret",
            "AI_SERVICE_REQUIRE_AUTH": "true",
        }, clear=False):
            missing = asyncio.run(protect_analysis_endpoints(request, next_handler))
            request.headers = {"x-ai-service-key": "wrong-secret"}
            incorrect = asyncio.run(protect_analysis_endpoints(request, next_handler))
            request.headers = {"x-ai-service-key": "test-secret"}
            correct = asyncio.run(protect_analysis_endpoints(request, next_handler))

        self.assertEqual(missing.status_code, 401)
        self.assertEqual(incorrect.status_code, 401)
        self.assertEqual(correct.status_code, 200)

    def test_missing_service_key_configuration_is_not_public(self):
        async def next_handler(received_request):
            return JSONResponse(status_code=200, content={"ok": True})

        request = SimpleNamespace(
            url=SimpleNamespace(path="/analyze-resume"),
            headers={},
            client=SimpleNamespace(host="test-client"),
        )

        with patch.dict(os.environ, {
            "AI_SERVICE_API_KEY": "",
            "AI_SERVICE_REQUIRE_AUTH": "true",
            "PYTHON_ENV": "production",
        }, clear=False):
            response = asyncio.run(protect_analysis_endpoints(request, next_handler))

        self.assertEqual(response.status_code, 503)

    def test_production_cannot_disable_authentication(self):
        async def next_handler(received_request):
            return JSONResponse(status_code=200, content={"ok": True})

        request = SimpleNamespace(
            url=SimpleNamespace(path="/validate-skill"),
            headers={},
            client=SimpleNamespace(host="test-client"),
        )

        with patch.dict(os.environ, {
            "AI_SERVICE_API_KEY": "test-secret",
            "AI_SERVICE_REQUIRE_AUTH": "false",
            "PYTHON_ENV": "production",
        }, clear=False):
            response = asyncio.run(protect_analysis_endpoints(request, next_handler))

        self.assertEqual(response.status_code, 401)

    def test_controlled_test_configuration_can_disable_auth(self):
        async def next_handler(received_request):
            return JSONResponse(status_code=200, content={"ok": True})

        request = SimpleNamespace(
            url=SimpleNamespace(path="/validate-skill"),
            headers={},
            client=SimpleNamespace(host="test-client"),
        )

        with patch.dict(os.environ, {
            "AI_SERVICE_REQUIRE_AUTH": "false",
            "PYTHON_ENV": "test",
        }, clear=False):
            response = asyncio.run(protect_analysis_endpoints(request, next_handler))

        self.assertEqual(response.status_code, 200)

    @patch.dict(os.environ, {
        "LLM_API_KEY": "test-key",
        "LLM_BASE_URL": "https://llm.example/v1",
        "LLM_MODEL": "test-model",
    })
    @patch("llm_resume_analyzer.urlopen")
    def test_malformed_skill_validation_fields_are_rejected(self, urlopen):
        response_body = {
            "choices": [{
                "message": {
                    "content": json.dumps({
                        "isValid": True,
                        "confidenceScore": 90,
                        "suggestedCanonicalName": "Rust",
                        "suggestedDomains": ["Programming"],
                        "duplicateDetected": "yes",
                        "reasoning": "Malformed duplicate marker.",
                        "modelVersion": "test-model",
                    })
                }
            }],
            "usage": {"prompt_tokens": 10, "completion_tokens": 10},
        }
        urlopen.return_value = io.BytesIO(json.dumps(response_body).encode("utf-8"))

        result = validate_skill_with_llm("Rust", "Systems language", ["Programming"])
        self.assertIsNone(result)


if __name__ == "__main__":
    unittest.main()
