const mongoose = require("mongoose");

const User = require("./userModel");
const Task = require("./taskModel");

const userFields =
  "full_name memberId email role skills specialization experience_years";

const getUsersWithWorkload = async () => {
  const [users, workloads] = await Promise.all([
    User.find({})
      .select(userFields)
      .sort({ full_name: 1 })
      .lean(),
    Task.aggregate([
      {
        $match: {
          assigned_to: { $ne: null },
          status: { $ne: "Completed" },
        },
      },
      {
        $group: {
          _id: "$assigned_to",
          active_tasks: { $sum: 1 },
        },
      },
    ]),
  ]);

  const workloadByUserId = new Map(
    workloads.map((workload) => [
      String(workload._id),
      workload.active_tasks,
    ])
  );

  return users.map((user) => {
    const activeTasks =
      workloadByUserId.get(String(user._id)) || 0;

    return {
      id: String(user._id),
      memberId: user.memberId || "",
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      skills: user.skills || [],
      specialization: user.specialization || "",
      experience_years: user.experience_years || 0,
      active_tasks: activeTasks,
      status: activeTasks >= 3 ? "Busy" : "Available",
    };
  });
};

const getTeam = async () => getUsersWithWorkload();

const getCandidates = async () => getUsersWithWorkload();

const updateResumeProfile = async (userId, profile) => {
  if (!mongoose.isValidObjectId(userId)) {
    return null;
  }

  return User.findByIdAndUpdate(
    userId,
    {
      $set: {
        skills: profile.skills,
        specialization: profile.specialization,
        experience_years: profile.experienceYears,
        resume_file_name: profile.fileName,
        resume_text: profile.resumeText,
        resume_analysis_status: "completed",
        normalized_skills: profile.normalizedSkills || profile.skills || [],
        skill_categories: profile.skillCategories || {},
        skill_evidence: profile.skillEvidence || [],
        primary_domain: profile.primaryDomain || "",
        secondary_domain: profile.secondaryDomain || "",
        domain_scores: profile.domainScores || {},
        confidence_score: profile.confidenceScore || 0,
        evidence: profile.evidence || [],
        project_analysis: profile.projectAnalysis || {},
        recommendations: profile.recommendations || {},
        model_version: profile.modelVersion || "",
        resume_analyzed_at: new Date(),
        professional_role: profile.professionalRole || "",
        technology_ecosystem: profile.technologyEcosystem || "",
        technology_relationships: profile.technologyRelationships || [],
        proposed_domains: profile.proposedDomains || [],
        classification_method: profile.classificationMethod || "",
        llm_usage: profile.llmUsage || {},
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).select("-password -resume_text");
};

const getResumeProfile = async (userId) => {
  if (!mongoose.isValidObjectId(userId)) {
    return null;
  }

  const user = await User.findById(userId)
    .select(
      "full_name memberId resume_file_name skills specialization experience_years resume_analysis_status normalized_skills skill_categories skill_evidence primary_domain secondary_domain domain_scores confidence_score evidence project_analysis recommendations model_version resume_analyzed_at professional_role technology_ecosystem technology_relationships proposed_domains classification_method llm_usage"
    )
    .lean();

  if (!user) {
    return null;
  }

  return {
    id: String(user._id),
    full_name: user.full_name,
    memberId: user.memberId || "",
    resume_file_name: user.resume_file_name || "",
    skills: user.skills || [],
    specialization: user.specialization || "",
    experience_years: user.experience_years || 0,
    normalized_skills: user.normalized_skills || user.skills || [],
    skill_categories: user.skill_categories || {},
    skill_evidence: user.skill_evidence || [],
    primary_domain: user.primary_domain || "",
    secondary_domain: user.secondary_domain || "",
    domain_scores: user.domain_scores || {},
    confidence_score: user.confidence_score || 0,
    evidence: user.evidence || [],
    project_analysis: user.project_analysis || {},
    recommendations: user.recommendations || {},
    model_version: user.model_version || "",
    resume_analyzed_at: user.resume_analyzed_at || null,
    professional_role: user.professional_role || "",
    technology_ecosystem: user.technology_ecosystem || "",
    technology_relationships: user.technology_relationships || [],
    proposed_domains: user.proposed_domains || [],
    classification_method: user.classification_method || "",
    llm_usage: user.llm_usage || {},
    analysis_status:
      user.resume_analysis_status ||
      (user.resume_file_name ? "unknown" : "not_uploaded"),
  };
};

module.exports = {
  getTeam,
  getCandidates,
  updateResumeProfile,
  getResumeProfile,
};
