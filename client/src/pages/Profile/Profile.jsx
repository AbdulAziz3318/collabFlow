import { useEffect, useState } from "react";
import {
  ArcElement,
  Chart as ChartJS,
  Legend,
  Tooltip,
} from "chart.js";
import { Doughnut } from "react-chartjs-2";
import "./Profile.css";

import API from "../../api/axios";
import { reanalyzeResume, uploadResume } from "../../services/userService";
import { resetPassword } from "../../services/authService";
import { getResumeSkillUsage } from "../../services/projectService";
import MemberIdBadge from "../../components/MemberIdBadge/MemberIdBadge";
import ManualSkillsManager from "../../components/Profile/ManualSkillsManager";

const fetchProfile = async () => {
  const response = await API.get("/auth/me");
  return response.data?.user || response.data;
};

const fetchProjectSkillUsage = async () => {
  const response = await getResumeSkillUsage();
  return response.data;
};

ChartJS.register(ArcElement, Tooltip, Legend);

const SKILL_CATEGORIES = {
  "Frontend Development": new Set([
    "html",
    "css",
    "javascript",
    "typescript",
    "react",
    "angular",
    "vue.js",
    "next.js",
    "tailwind css",
    "pcf",
    "figma",
    "ui",
    "ux",
  ]),
  "Backend Development": new Set([
    "node.js",
    "express",
    "express.js",
    "java",
    "spring boot",
    "python",
    "flask",
    "django",
    "php",
    "c",
    "c++",
    "c#",
  ]),
  Database: new Set([
    "mongodb",
    "mysql",
    "postgresql",
    "sql",
    "dataverse",
    "oracle database",
    "sql server",
    "sap hana",
  ]),
  "AI & Machine Learning": new Set([
    "machine learning", "deep learning", "tensorflow", "pytorch",
    "scikit-learn", "nlp", "computer vision", "opencv", "keras",
    "generative ai", "large language models",
  ]),
  "Data Science": new Set([
    "pandas", "numpy", "matplotlib", "seaborn", "statistics", "data analysis",
  ]),
  "Data Analytics & BI": new Set([
    "power bi", "tableau", "excel", "data visualization",
  ]),
  "Cloud & DevOps": new Set([
    "aws", "azure", "microsoft azure", "google cloud", "docker",
    "kubernetes", "jenkins", "github actions", "ci/cd", "terraform",
    "ansible", "linux",
  ]),
  "Microsoft Power Platform": new Set([
    "power apps", "power automate", "power bi", "dataverse",
    "power pages", "power platform",
  ]),
  "CRM & ERP": new Set([
    "dynamics 365", "salesforce", "sap", "servicenow", "oracle erp",
    "mendix", "outsystems", "appian", "apex", "lightning", "abap", "fiori",
  ]),
  Automation: new Set([
    "power automate", "uipath", "automation anywhere", "blue prism", "rpa",
  ]),
  Cybersecurity: new Set([
    "network security", "cryptography", "ethical hacking",
    "penetration testing", "vulnerability assessment", "siem",
    "security operations",
  ]),
  "Mobile Development": new Set([
    "flutter", "dart", "kotlin", "swift", "react native", "android studio", "firebase",
  ]),
  "UI/UX Design": new Set([
    "figma", "ui/ux", "wireframing", "prototyping", "responsive design",
  ]),
  "Testing & QA": new Set([
    "software testing", "quality assurance", "selenium", "cypress",
    "playwright", "jest", "junit",
  ]),
  "Embedded & IoT": new Set([
    "embedded systems", "iot", "firmware", "arduino", "raspberry pi",
  ]),
  Blockchain: new Set([
    "blockchain", "solidity", "smart contracts", "web3", "ethereum",
  ]),
  "Other Skills": new Set(["git", "github"]),
};

const skillCategoryFor = (skill) => {
  const key = String(skill).trim().toLowerCase();
  return (
    Object.entries(SKILL_CATEGORIES).find(
      ([, categorySkills]) => categorySkills.has(key)
    )?.[0] || "Other Skills"
  );
};

const CATEGORY_KEY_LABELS = {
  frontend: "Frontend Development",
  backend: "Backend Development",
  database: "Database",
  ai_ml: "AI & Machine Learning",
  data: "Data Science",
  data_science: "Data Science",
  business_intelligence: "Data Analytics & BI",
  low_code: "Microsoft Power Platform",
  cloud: "Cloud & DevOps",
  cloud_devops: "Cloud & DevOps",
  microsoft_power_platform: "Microsoft Power Platform",
  crm: "CRM & ERP",
  erp: "CRM & ERP",
  crm_erp: "CRM & ERP",
  enterprise: "CRM & ERP",
  automation: "Automation",
  cybersecurity: "Cybersecurity",
  mobile: "Mobile Development",
  ui_ux: "UI/UX Design",
  design: "UI/UX Design",
  testing: "Testing & QA",
  embedded_iot: "Embedded & IoT",
  blockchain: "Blockchain",
  other: "Other Skills",
};

const RESUME_SKILL_CATEGORIES = [
  "Frontend Development",
  "Backend Development",
  "Database",
  "AI & Machine Learning",
  "Data Science",
  "Data Analytics & BI",
  "Cloud & DevOps",
  "Microsoft Power Platform",
  "CRM & ERP",
  "Automation",
  "Cybersecurity",
  "Mobile Development",
  "UI/UX Design",
  "Testing & QA",
  "Embedded & IoT",
  "Blockchain",
  "Other Skills",
];

const Profile = () => {
  const [user, setUser] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");

  const [resumeFile, setResumeFile] = useState(null);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeMessage, setResumeMessage] = useState("");
  const [resumeError, setResumeError] = useState("");
  const [reanalyzeLoading, setReanalyzeLoading] = useState(false);

  const [projectSkillUsage, setProjectSkillUsage] = useState([]);
  const [analyzedProjectCount, setAnalyzedProjectCount] = useState(0);
  const [analyzedTaskCount, setAnalyzedTaskCount] = useState(0);
  const [skillUsageLoading, setSkillUsageLoading] = useState(true);
  const [skillUsageError, setSkillUsageError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const loadProfile = async () => {
    try {
      const profile = await fetchProfile();
      setProfileError("");
      setUser(profile);
    } catch (error) {
      console.error("PROFILE ERROR:", error);

      setProfileError(
        error.response?.data?.message ||
          "Unable to load profile."
      );
    } finally {
      setProfileLoading(false);
    }
  };

  const loadProjectSkillUsage = async () => {
    try {
      setSkillUsageLoading(true);
      const data = await fetchProjectSkillUsage();
      setProjectSkillUsage(
        Array.isArray(data.skills) ? data.skills : []
      );
      setAnalyzedProjectCount(
        Number(data.total_projects) || 0
      );
      setAnalyzedTaskCount(
        Number(data.total_tasks) || 0
      );
      setSkillUsageError("");
    } catch (error) {
      setSkillUsageError(
        error.response?.data?.message ||
          "Unable to load project skill usage."
      );
    } finally {
      setSkillUsageLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    fetchProfile()
      .then((profile) => {
        if (isMounted) {
          setProfileError("");
          setUser(profile);
        }
      })
      .catch((error) => {
        console.error("PROFILE ERROR:", error);

        if (isMounted) {
          setProfileError(
            error.response?.data?.message ||
              "Unable to load profile."
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setProfileLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    fetchProjectSkillUsage()
      .then((data) => {
        if (isMounted) {
          setProjectSkillUsage(
            Array.isArray(data.skills) ? data.skills : []
          );
          setAnalyzedProjectCount(
            Number(data.total_projects) || 0
          );
          setAnalyzedTaskCount(
            Number(data.total_tasks) || 0
          );
          setSkillUsageError("");
        }
      })
      .catch((error) => {
        if (isMounted) {
          setSkillUsageError(
            error.response?.data?.message ||
              "Unable to load project skill usage."
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setSkillUsageLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleFileChange = (event) => {
    setResumeMessage("");
    setResumeError("");

    const file = event.target.files?.[0];

    if (!file) {
      setResumeFile(null);
      return;
    }

    const extension =
      file.name.split(".").pop()?.toLowerCase();

    if (
      !["pdf", "docx", "txt"].includes(extension)
    ) {
      setResumeError(
        "Only PDF, DOCX and TXT resumes are allowed."
      );

      event.target.value = "";
      setResumeFile(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setResumeError(
        "Resume must be smaller than 5 MB."
      );

      event.target.value = "";
      setResumeFile(null);
      return;
    }

    setResumeFile(file);
  };

  const handleResumeUpload = async () => {
    setResumeMessage("");
    setResumeError("");

    if (!resumeFile) {
      setResumeError(
        "Please choose your resume first."
      );
      return;
    }

    try {
      setResumeLoading(true);

      const response = await uploadResume(resumeFile);

      setResumeMessage(
        response.data?.message ||
          "Resume analyzed successfully."
      );

      setResumeFile(null);

      const input =
        document.getElementById(
          "resume-upload"
        );

      if (input) {
        input.value = "";
      }

      await loadProfile();
      await loadProjectSkillUsage();
    } catch (error) {
      console.error(
        "RESUME UPLOAD ERROR:",
        error
      );

      setResumeError(
        error.response?.data?.message ||
          "Resume analysis failed."
      );
      if (error.response?.data?.resume_saved) {
        await loadProfile();
      }
    } finally {
      setResumeLoading(false);
    }
  };

  const handleReanalyze = async () => {
    setResumeMessage("");
    setResumeError("");
    try {
      setReanalyzeLoading(true);
      const response = await reanalyzeResume();
      setResumeMessage(
        response.data?.message ||
          "Resume reanalyzed successfully."
      );
      await loadProfile();
      await loadProjectSkillUsage();
    } catch (error) {
      setResumeError(
        error.response?.data?.message ||
          "Unable to reanalyze resume."
      );
    } finally {
      setReanalyzeLoading(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    setPasswordError("");
    setPasswordSuccess("");

    if (
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      setPasswordError(
        "Please fill all password fields."
      );
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError(
        "New password must contain at least 6 characters."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(
        "New password and confirm password do not match."
      );
      return;
    }

    try {
      setPasswordLoading(true);

      const response =
        await resetPassword({
          currentPassword,
          newPassword,
        });

      setPasswordSuccess(
        response.data?.message ||
          "Password updated successfully."
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordError(
        error.response?.data?.message ||
          "Unable to update password."
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  const name =
    user?.full_name ||
    user?.name ||
    "User";

  const email =
    user?.email ||
    "No email";

  const role =
    user?.role ||
    "Member";

  const hasResume = Boolean(user?.resume_file_name);
  const analysisUnavailable = user?.resume_analysis_status === "unavailable";
  const specialization =
    user?.specialization ||
    (analysisUnavailable
      ? "Analysis unavailable"
      : hasResume
        ? "Not identified"
        : "—");

  const experience =
    Number(user?.experience_years) || 0;

  const rawSkills =
    Array.isArray(user?.normalized_skills) && user.normalized_skills.length
      ? user.normalized_skills
      : Array.isArray(user?.skills)
        ? user.skills
        : [];
  const skills = [...new Set(
    rawSkills
      .map((skill) => typeof skill === "string" ? skill.trim() : "")
      .filter(Boolean)
  )];
  const analysisReady =
    user?.resume_analysis_status === "completed" ||
    skills.length > 0;
  const primaryDomain =
    user?.primary_domain ||
    (analysisUnavailable
      ? "Analysis unavailable"
      : hasResume
        ? "Insufficient evidence for domain classification"
        : "Upload a resume to analyze");
  const secondaryDomain = user?.secondary_domain || "—";
  const domainScores =
    user?.domain_scores &&
    typeof user.domain_scores === "object"
      ? user.domain_scores
      : {};
  const confidence =
    Number.isFinite(Number(user?.confidence_score)) &&
    user?.resume_analysis_status === "completed"
      ? Number(user.confidence_score)
      : null;
  const skillCategories =
    user?.skill_categories &&
    typeof user.skill_categories === "object"
      ? user.skill_categories
      : {};
  const groupedResumeSkills = Object.fromEntries(
    RESUME_SKILL_CATEGORIES.map((category) => [category, []])
  );
  Object.entries(skillCategories).forEach(([key, values]) => {
    const category =
      CATEGORY_KEY_LABELS[key.toLowerCase()] ||
      CATEGORY_KEY_LABELS[key.toLowerCase().replaceAll(" ", "_")];
    if (category && Array.isArray(values)) {
      values.forEach((value) => {
        if (
          typeof value === "string" &&
          !groupedResumeSkills[category].includes(value)
        ) {
          groupedResumeSkills[category].push(value);
        }
      });
    }
  });
  if (!Object.values(groupedResumeSkills).some((items) => items.length)) {
    skills.forEach((skill) => {
      const category = skillCategoryFor(skill);
      groupedResumeSkills[category].push(skill);
    });
  }
  const populatedSkillCategories = Object.entries(groupedResumeSkills)
    .filter(([, values]) => values.length > 0);
  const rawSkillEvidence = Array.isArray(user?.skill_evidence)
    ? user.skill_evidence
    : [];
  const skillEvidenceRows = skills.map((skill) => {
    const evidence = rawSkillEvidence.find(
      (item) =>
        (item?.name || item?.skill || "").toLowerCase() ===
        skill.toLowerCase()
    );
    return {
      name: skill,
      category:
        evidence?.category ||
        populatedSkillCategories.find(([, items]) => items.includes(skill))?.[0] ||
        skillCategoryFor(skill),
      mentions: Number(evidence?.mentions) || 1,
      source: Array.isArray(evidence?.evidence_source)
        ? evidence.evidence_source.join(", ")
        : evidence?.evidence_source || "Resume text",
      project: evidence?.project_association
        ? typeof evidence.project_association === "string"
          ? evidence.project_association
          : "Project evidence"
        : "—",
      confidence: Number.isFinite(Number(evidence?.confidence))
        ? Number(evidence.confidence)
        : null,
      confirmed: evidence?.confirmed !== false && evidence?.inferred !== true,
    };
  });
  const projectAnalysis =
    user?.project_analysis &&
    typeof user.project_analysis === "object"
      ? user.project_analysis
      : {};
  const recommendations =
    user?.recommendations &&
    typeof user.recommendations === "object"
      ? user.recommendations
      : {};
  const technologyRelationships =
    Array.isArray(user?.technology_relationships)
      ? user.technology_relationships
      : [];
  const proposedDomains =
    Array.isArray(user?.proposed_domains)
      ? user.proposed_domains
      : [];
  const projectList = Array.isArray(projectAnalysis.projects)
    ? projectAnalysis.projects
    : [];
  const projectsAnalyzed =
    projectList.length ||
    (typeof projectAnalysis.projectText === "string" &&
    projectAnalysis.projectText.trim()
      ? 1
      : 0);
  const chartCategories = populatedSkillCategories.filter(([, items]) => items.length);
  const skillChartData = {
    labels: chartCategories.map(([category]) => category),
    datasets: [{
      data: chartCategories.map(([, items]) => items.length),
      backgroundColor: [
        "#4f46e5", "#0ea5e9", "#10b981", "#8b5cf6", "#f59e0b",
        "#ec4899", "#14b8a6", "#6366f1", "#f97316", "#84cc16",
        "#06b6d4", "#a855f7", "#ef4444", "#64748b", "#22c55e",
        "#eab308", "#94a3b8",
      ],
      borderWidth: 0,
    }],
  };

  const groupedSkillUsage = projectSkillUsage.reduce(
    (groups, item) => {
      const category = skillCategoryFor(item.skill);
      if (!groups[category]) {
        groups[category] = [];
      }
      groups[category].push(item);
      return groups;
    },
    {}
  );
  const skillSections = [
    "Frontend",
    "Backend",
    "Database",
    "Other Skills",
  ]
    .filter((category) => groupedSkillUsage[category]?.length)
    .map((category) => ({
      category,
      items: groupedSkillUsage[category],
    }));

  return (
    <div className="profile-page">

      <div className="profile-header">
        <div>
          <span>ACCOUNT</span>

          <h1>My Profile</h1>

          <p>
            Manage your account, resume,
            skills and security.
          </p>
        </div>
      </div>

      {profileError && (
        <div className="profile-error-box">
          {profileError}
        </div>
      )}

      <div className="profile-layout">

        <div className="profile-main">

          <div className="profile-card profile-user-card">
            {profileLoading ? (
              <div className="profile-account-skeleton" role="status" aria-label="Loading profile">
                <span />
                <span />
                <span />
              </div>
            ) : (
              <>
            <div className="profile-user-header">

              <div className="profile-avatar">
                {name.charAt(0).toUpperCase()}
              </div>

              <div>
                <h2>{name}</h2>
                <p>{email}</p>

                <span className="role-badge">
                  {role}
                </span>
                <MemberIdBadge
                  memberId={user?.memberId}
                  label="Member Identification"
                  className="profile-member-id"
                />
              </div>

            </div>

            <div className="profile-stats">

              <div>
                <span>Specialization</span>

                <strong>
                  {specialization}
                </strong>
              </div>

              <div>
                <span>Experience</span>

                <strong>
                  {experience} Years
                </strong>
              </div>

              <div>
                <span>Skills</span>

                <strong>
                  {skills.length}
                </strong>
              </div>

            </div>
              </>
            )}
          </div>

          <div className="profile-card profile-resume-card">

            <div className="section-title">
              <span>RESUME ANALYSIS</span>

              <h2>
                Upload Your Resume
              </h2>

              <p>
                Upload your resume and
                CollabFlow AI will detect
                your technical skills,
                specialization and experience.
              </p>
            </div>

            <div className="resume-upload-area">

              <input
                id="resume-upload"
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={handleFileChange}
              />

              <label
                htmlFor="resume-upload"
                className="resume-file-label"
              >
                <div className="upload-icon">
                  ↑
                </div>

                <div>
                  <strong>
                    {resumeFile
                      ? resumeFile.name
                      : "Choose Resume"}
                  </strong>

                  <span>
                    PDF, DOCX or TXT • Max 5 MB
                  </span>
                </div>
              </label>

              <button
                className="analyze-btn"
                onClick={handleResumeUpload}
                disabled={
                  !resumeFile ||
                  resumeLoading
                }
              >
                {resumeLoading
                  ? "Analyzing Resume..."
                  : "Analyze Resume"}
              </button>

            </div>

            {resumeMessage && (
              <div className="resume-success">
                {resumeMessage}
              </div>
            )}

            {resumeError && (
              <div className="resume-error">
                {resumeError}
              </div>
            )}

            {user?.resume_file_name && (
              <div className="current-resume">
                <div>
                  <span>Current Resume</span>
                  <strong>{user.resume_file_name}</strong>
                </div>
                <div>
                  <span>Analysis status</span>
                  <strong>
                    {user.resume_analysis_status ||
                      "unknown"}
                  </strong>
                </div>
              </div>
            )}

            {user?.resume_file_name && (
              <button
                className="reanalyze-btn"
                onClick={handleReanalyze}
                disabled={
                  reanalyzeLoading ||
                  user.has_resume_text === false
                }
              >
                {reanalyzeLoading
                  ? "Reanalyzing..."
                  : user.has_resume_text === false
                    ? "Re-upload Resume to Analyze"
                    : "Reanalyze Existing Resume"}
              </button>
            )}

          </div>

          
          <div className={`profile-card ai-intelligence-card${profileLoading ? " is-profile-loading" : ""}`}>
            <div className="section-title">
              <span>AI RESUME INTELLIGENCE & DOMAIN ANALYTICS</span>
              <h2>Candidate Domain Profile</h2>
              <p>
                Evidence-based profile generated from resume skills,
                project descriptions and responsibilities.
              </p>
            </div>

            {profileLoading && (
              <div
                className="profile-card-skeleton"
                role="status"
                aria-label="Loading profile intelligence"
              >
                <span />
                <span />
                <span />
              </div>
            )}

            {!profileLoading && (
              <div className="domain-profile-grid">
                <div>
                  <span>Primary Domain</span>
                  <strong>{primaryDomain}</strong>
                </div>

                <div>
                  <span>Secondary Domain</span>
                  <strong>
                    {user?.secondary_domain ||
                      (analysisReady ? "None" : secondaryDomain)}
                  </strong>
                </div>

                <div>
                  <span>Specialization</span>
                  <strong>{specialization}</strong>
                </div>

                <div>
                  <span>Professional Role</span>
                  <strong>
                    {user?.professional_role || specialization}
                  </strong>
                </div>

                <div>
                  <span>Technology Ecosystem</span>
                  <strong>
                    {user?.technology_ecosystem || "Not identified"}
                  </strong>
                </div>

                <div>
                  <span>Confidence</span>
                  <strong>
                    {confidence === null
                      ? analysisUnavailable
                        ? "Unavailable"
                        : hasResume
                          ? "Pending analysis"
                          : "—"
                      : confidence === 0 &&
                          primaryDomain ===
                            "Insufficient evidence for domain classification"
                        ? "Insufficient evidence"
                        : `${confidence.toFixed(1)}%`}
                  </strong>
                </div>
              </div>
            )}

            {Object.keys(domainScores).length > 0 && (
              <div className="domain-score-section">
                <h3>Domain Scores</h3>

                {Object.entries(domainScores)
                  .sort(([, left], [, right]) => right - left)
                  .map(([domain, score]) => (
                    <div className="domain-score-row" key={domain}>
                      <div className="domain-score-label">
                        <span>{domain}</span>
                        <strong>{Number(score).toFixed(1)}</strong>
                      </div>

                      <div className="domain-score-track">
                        <div
                          className="domain-score-fill"
                          style={{
                            width: `${Math.min(
                              100,
                              Number(score) || 0
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {(projectAnalysis.projectText ||
              projectAnalysis.responsibilityText) && (
              <div className="project-analysis">
                <h3>Project & Responsibility Evidence</h3>

                {projectAnalysis.projectText && (
                  <p>{projectAnalysis.projectText}</p>
                )}

                {projectAnalysis.responsibilityText && (
                  <p>{projectAnalysis.responsibilityText}</p>
                )}
              </div>
            )}

            {technologyRelationships.length > 0 && (
              <div className="learning-recommendations">
                <h3>Technology Relationships</h3>

                {technologyRelationships.map((item, index) => (
                  <p
                    key={`${item.name || item.domain || "relationship"}-${index}`}
                  >
                    <strong>{item.name || item.domain}</strong>
                    {" — "}
                    {(item.technologies ||
                      item.supporting_skills ||
                      []).join(", ")}
                    {item.reason ? `: ${item.reason}` : ""}
                  </p>
                ))}
              </div>
            )}

            {Array.isArray(recommendations.learning) &&
              recommendations.learning.length > 0 && (
                <div className="learning-recommendations">
                  <h3>Skills to Improve</h3>
                  <div className="intelligence-tags">
                    {recommendations.learning.map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </div>
                </div>
              )}

            {proposedDomains.length > 0 && (
              <div className="learning-recommendations">
                <h3>Domain Proposals (Review Required)</h3>
                <div className="intelligence-tags">
                  {proposedDomains.map((item) => (
                    <span key={item.name} title={item.reason}>
                      {item.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>


          <div className={`profile-card resume-skills-analytics${profileLoading ? " is-profile-loading" : ""}`}>
              <div className="section-title">
                <span>RESUME SKILLS ANALYTICS</span>
                <h2>Extracted Skills & Evidence</h2>
                <p>
                  Skills are normalized from the uploaded resume and grouped
                  by the evidence categories returned by the analysis.
                </p>
              </div>

              {profileLoading && (
                <div className="profile-card-skeleton profile-skills-skeleton" role="status" aria-label="Loading extracted skills">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              )}

              {hasResume && user?.resume_analysis_status === "unavailable" && (
                <div className="resume-error" role="alert">
                  Resume analysis is unavailable. Use “Reanalyze Existing Resume”
                  after the AI service is available.
                </div>
              )}

              {!hasResume ? (
                <div className="empty-skills">
                  Upload a resume to see extracted skill analytics.
                </div>
              ) : !analysisReady ? (
                <div className="empty-skills">
                  Resume analysis has not completed yet.
                </div>
              ) : (
                <>
                  <div className="resume-skill-overview">
                    <div>
                      <span>Total skills</span>
                      <strong>{skills.length}</strong>
                    </div>
                    <div>
                      <span>Skill categories</span>
                      <strong>{populatedSkillCategories.length}</strong>
                    </div>
                    <div>
                      <span>Projects analyzed</span>
                      <strong>{projectsAnalyzed}</strong>
                    </div>
                    <div>
                      <span>Primary domain</span>
                      <strong>{primaryDomain}</strong>
                    </div>
                  </div>

                  {skills.length === 0 ? (
                    <div className="empty-skills">
                      No technical skills identified in this resume.
                    </div>
                  ) : (
                    <>
                      <div className="resume-skills-layout">
                        <div className="resume-skill-categories">
                          <h3>Categorized Skills</h3>
                          {RESUME_SKILL_CATEGORIES.map((category) => {
                            const items = groupedResumeSkills[category];
                            return (
                              <details
                                className="resume-skill-category"
                                key={category}
                                open={items.length > 0}
                              >
                                <summary>
                                  <span>{category}</span>
                                  <strong>{items.length}</strong>
                                </summary>
                                {items.length > 0 ? (
                                  <div className="intelligence-tags">
                                    {items.map((skill) => (
                                      <span key={skill}>{skill}</span>
                                    ))}
                                  </div>
                                ) : (
                                  <small>No skills in this category.</small>
                                )}
                              </details>
                            );
                          })}
                        </div>

                        {chartCategories.length > 0 && (
                          <div className="resume-skill-chart">
                            <h3>Skill Distribution</h3>
                            <Doughnut
                              data={skillChartData}
                              options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: {
                                  legend: {
                                    position: "bottom",
                                    labels: { boxWidth: 10, font: { size: 10 } },
                                  },
                                },
                              }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="resume-skill-evidence">
                        <h3>Skill Evidence</h3>
                        <div className="resume-skill-evidence-list">
                          {skillEvidenceRows.map((item) => (
                            <article key={item.name}>
                              <div>
                                <strong>{item.name}</strong>
                                <span>{item.category}</span>
                              </div>
                              <small>
                                {item.mentions} mention
                                {item.mentions === 1 ? "" : "s"} · {item.source} ·
                                {" "}{item.confirmed ? "Explicit" : "Inferred"}
                                {item.confidence !== null
                                  ? ` · ${item.confidence}% confidence`
                                  : ""}
                                {item.project !== "—" ? ` · ${item.project}` : ""}
                              </small>
                            </article>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {projectList.length > 0 ? (
                    <div className="resume-project-list">
                      <h3>Project Experience</h3>
                      {projectList.map((project, index) => (
                        <article key={`${project.title || "project"}-${index}`}>
                          <h4>{project.title || `Project ${index + 1}`}</h4>
                          <p>{project.description || project.evidence_quote}</p>
                          <small>
                            Technologies: {(project.technologies || []).join(", ") || "—"}
                            {" · "}Domain: {project.associated_domain || "Not identified"}
                          </small>
                          {project.responsibilities?.length > 0 && (
                            <p>{project.responsibilities.join(" · ")}</p>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : projectAnalysis.projectText ? (
                    <div className="resume-project-list">
                      <h3>Project Experience</h3>
                      <article>
                        <h4>Projects identified in resume</h4>
                        <p>{projectAnalysis.projectText}</p>
                        <small>
                          Technologies: {skillEvidenceRows
                            .filter((item) => item.project !== "—")
                            .map((item) => item.name)
                            .join(", ") || "Not identified"}
                          {" · "}Domain: {primaryDomain}
                        </small>
                      </article>
                    </div>
                  ) : (
                    <div className="empty-skills">
                      No project descriptions were identified in this resume.
                    </div>
                  )}

                  {Array.isArray(recommendations.learning) &&
                    recommendations.learning.length > 0 && (
                      <div className="learning-recommendations">
                        <h3>Recommended Skills to Learn</h3>
                        <div className="intelligence-tags">
                          {recommendations.learning.map((item) => (
                            <span key={item}>{item}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  {Array.isArray(recommendations.domains) &&
                    recommendations.domains.length > 0 && (
                      <div className="learning-recommendations">
                        <h3>Related Domains</h3>
                        <div className="intelligence-tags">
                          {recommendations.domains.map((item) => (
                            <span key={item}>{item}</span>
                          ))}
                        </div>
                      </div>
                    )}
                </>
              )}
          </div>

          <ManualSkillsManager />

          <div className={`profile-card profile-usage-card${profileLoading ? " is-profile-loading" : ""}`}>

            <div className="section-title">
              <span>AI PROFILE</span>

              <h2>
                Resume Skills in Your Projects
              </h2>

              <p>
                Only skills extracted from your resume
                are shown. Percentages measure how much
                of your project and task text uses each
                skill.
              </p>
            </div>

            {profileLoading && (
              <div className="profile-card-skeleton" role="status" aria-label="Loading skill usage">
                <span />
                <span />
                <span />
              </div>
            )}

            {!skillUsageLoading && !skillUsageError && (
              <div className="skill-usage-summary">
                {analyzedProjectCount} project
                {analyzedProjectCount === 1 ? "" : "s"} and{" "}
                {analyzedTaskCount} task
                {analyzedTaskCount === 1 ? "" : "s"} analyzed
              </div>
            )}

            {skillUsageError ? (
              <div className="resume-error" role="alert">
                {skillUsageError}
              </div>
            ) : skillUsageLoading ? (
              <div className="empty-skills">
                Calculating project skill usage...
              </div>
            ) : skills.length > 0 ? (
              <>
                {analyzedProjectCount === 0 &&
                  analyzedTaskCount === 0 && (
                  <div className="empty-skills">
                    No related projects or tasks found yet.
                    Add a project or get assigned a task to
                    start tracking skill usage.
                  </div>
                )}
                {skillSections.map(
                  ({ category, items }) => (
                    <section
                      className="skill-category"
                      key={category}
                    >
                      <h3>{category}</h3>
                      <div className="skill-usage-grid">
                        {items.map((item) => {
                          const percentage = Math.min(
                            100,
                            Math.max(0, Number(item.percentage) || 0)
                          );

                          return (
                            <article
                              className="skill-usage-card"
                              key={item.skill}
                            >
                              <div className="skill-usage-heading">
                                <strong>{item.skill}</strong>
                                <strong>{percentage.toFixed(2)}%</strong>
                              </div>
                              <div
                                className="skill-usage-track"
                                role="progressbar"
                                aria-label={`${item.skill} project text usage`}
                                aria-valuemin="0"
                                aria-valuemax="100"
                                aria-valuenow={percentage}
                              >
                                <div
                                  className="skill-usage-fill"
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                              <small>
                                {item.mentions} mention
                                {item.mentions === 1 ? "" : "s"} ·{" "}
                                {item.matched_words} of {item.content_words} words
                              </small>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  )
                )}
              </>
            ) : (
              <div className="empty-skills">
                No skills detected yet.
                Upload your resume above.
              </div>
            )}

          </div>

        </div>

      </div>

      <details className="profile-card profile-security-accordion">
        <summary>
          <div>
            <span>SECURITY</span>
            <strong>Security &amp; Password</strong>
          </div>
          <span className="profile-security-toggle">Expand</span>
        </summary>

        <form
          className="password-form"
          onSubmit={handleResetPassword}
        >
          <label>
            Current Password
          </label>
          <input
            type="password"
            value={currentPassword}
            onChange={(event) =>
              setCurrentPassword(event.target.value)
            }
            placeholder="Current password"
          />

          <label>
            New Password
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(event) =>
              setNewPassword(event.target.value)
            }
            placeholder="New password"
          />

          <label>
            Confirm Password
          </label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) =>
              setConfirmPassword(event.target.value)
            }
            placeholder="Confirm password"
          />

          {passwordError && (
            <div className="password-error">
              {passwordError}
            </div>
          )}

          {passwordSuccess && (
            <div className="password-success">
              {passwordSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={passwordLoading}
          >
            {passwordLoading
              ? "Updating..."
              : "Reset Password"}
          </button>
        </form>
      </details>

    </div>
  );
};

export default Profile;