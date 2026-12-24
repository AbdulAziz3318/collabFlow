const fs =
  require("fs");

const path =
  require("path");

const pdfParse =
  require("pdf-parse");

const mammoth =
  require("mammoth");

const {
  getTeam,
  getCandidates,
  updateResumeProfile,
  getResumeProfile,
} =
  require("../models/teamModel");

const Project =
  require("../models/projectModel");

const mongoose =
  require("mongoose");
const axios =
  require("axios");

const {
  analyzeResume,
  scoreCandidate,
} =
  require("../services/intelligenceService");
const { syncPrimaryResume } =
  require("../services/resumeCompatibilityService");

const fetchTeam = async (
  req,
  res
) => {
  try {
    const members =
      await getTeam();

    return res
      .status(200)
      .json(members);
  } catch (error) {
    console.error(
      "FETCH TEAM ERROR:",
      error
    );

    return res
      .status(500)
      .json({
        message:
          "Failed to fetch team",
      });
  }
};

const fetchResume = async (
  req,
  res
) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const requesterId = req.user?.id;
    const isSelf = String(requesterId) === String(userId);

    if (!isSelf) {
      const sharesProject = await Project.exists({
        $and: [
          {
            $or: [
              { manager: requesterId },
              { members: requesterId },
            ],
          },
          {
            $or: [
              { manager: userId },
              { members: userId },
            ],
          },
        ],
      });

      if (!sharesProject) {
        return res.status(403).json({
          message:
            "You do not have permission to view this resume profile",
        });
      }
    }

    const resumeProfile =
      await getResumeProfile(userId);

    if (!resumeProfile) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    return res.status(200).json(resumeProfile);
  } catch (error) {
    console.error("Fetch resume profile error:", error.message);

    return res.status(500).json({
      message: "Failed to fetch resume profile",
    });
  }
};

const extractText = async (
  file
) => {
  const extension =
    path
      .extname(
        file.originalname
      )
      .toLowerCase();

  if (
    extension === ".pdf"
  ) {
    const buffer =
      file.buffer ||
      fs.readFileSync(file.path);

    const result =
      await pdfParse(
        buffer
      );

    return result.text || "";
  }

  if (
    extension === ".docx"
  ) {
    const result =
      file.buffer
        ? await mammoth.extractRawText({ buffer: file.buffer })
        : await mammoth.extractRawText({ path: file.path });

    return result.value || "";
  }

  if (
    extension === ".txt"
  ) {
    return file.buffer
      ? file.buffer.toString("utf8")
      : fs.readFileSync(file.path, "utf8");
  }

  throw new Error(
    "Unsupported resume format"
  );
};

const uploadResume = async (
  req,
  res
) => {
  let uploadedPath = null;

  try {
    const { userId } =
      req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    if (req.user.id !== userId) {
      return res
        .status(403)
        .json({
          message:
            "You can only upload your own resume",
        });
    }

    if (!req.file) {
      return res
        .status(400)
        .json({
          message:
            "Please select a resume file",
        });
    }

    uploadedPath =
      req.file.path;

    const resumeText =
      await extractText(
        req.file
      );

    if (
      !resumeText ||
      !resumeText.trim()
    ) {
      return res
        .status(400)
        .json({
          message:
            "No readable text found in resume",
        });
    }

    let analysis = analyzeResume(resumeText);
    try {
      const aiResponse = await axios.post(
        `${process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"}/analyze-resume`,
        { resume_text: resumeText },
        {
          timeout: 90000,
          headers: process.env.AI_SERVICE_API_KEY
            ? { "x-ai-service-key": process.env.AI_SERVICE_API_KEY }
            : {}
        }
      );
      if (aiResponse.data) {
        analysis = {
          ...analysis,
          ...aiResponse.data,
          skills: aiResponse.data.skills || analysis.skills,
          specialization: aiResponse.data.specialization || analysis.specialization,
          experienceYears: aiResponse.data.experience_years ?? analysis.experienceYears,
        };
      }
    } catch (aiError) {
      console.error("Python AI service error:", aiError.message);
    }

    const updatedUser =
      await updateResumeProfile(
        userId,
        {
          skills:
            analysis.skills,

          specialization:
            analysis.specialization,

          experienceYears:
            analysis.experienceYears,

          fileName:
            req.file
              .originalname,

          resumeText,
          normalizedSkills: analysis.normalizedSkills || analysis.normalized_skills || analysis.skills,
          skillCategories: analysis.skillCategories || analysis.skill_categories,
          skillEvidence: analysis.skillEvidence || analysis.skill_evidence,
          primaryDomain: analysis.primaryDomain || analysis.primary_domain,
          secondaryDomain: analysis.secondaryDomain || analysis.secondary_domain,
          domainScores: analysis.domainScores || analysis.domain_scores,
          confidenceScore: analysis.confidenceScore || analysis.confidence_score,
          evidence: analysis.evidence,
          projectAnalysis: analysis.projectAnalysis || analysis.project_analysis,
          recommendations: analysis.recommendations,
          modelVersion: analysis.modelVersion || analysis.model_version,
          professionalRole: analysis.professionalRole || analysis.professional_role,
          technologyEcosystem: analysis.technologyEcosystem || analysis.technology_ecosystem,
          technologyRelationships: analysis.technologyRelationships || analysis.technology_relationships,
          proposedDomains: analysis.proposedDomains || analysis.proposed_domains,
          classificationMethod: analysis.classificationMethod || analysis.classification_method,
          llmUsage: analysis.llmUsage || analysis.llm_usage,
        }
      );

    if (!updatedUser) {
      return res
        .status(404)
        .json({
          message:
            "User not found",
        });
    }

    const resumeSync = await syncPrimaryResume({
      userId,
      originalFilename: req.file.originalname,
      storageKey: "",
      mimeType: req.file.mimetype || "",
      fileSize: req.file.size || 0,
      extractionStatus: "completed",
      analysisStatus: "completed",
      extractedText: resumeText,
      aiMetadata: analysis,
    });

    return res
      .status(200)
      .json({
        message:
          "Resume analyzed successfully",
        resume_compatibility: resumeSync.synced
          ? "synchronized"
          : `synchronization_failed:${resumeSync.reason || "unknown"}`,

        analysis: {
          skills:
            analysis.skills,

          specialization:
            analysis.specialization,

          experience_years:
            analysis.experienceYears,

          resume_file_name:
            req.file
              .originalname,
        },
      });
  } catch (error) {
    console.error(
      "RESUME ERROR:",
      error
    );

    return res
      .status(500)
      .json({
        message:
          error.message ||
          "Resume analysis failed",
      });
  } finally {
    if (
      uploadedPath &&
      fs.existsSync(
        uploadedPath
      )
    ) {
      try {
        fs.unlinkSync(
          uploadedPath
        );
      } catch (
        cleanupError
      ) {
        console.error(
          "Resume cleanup error:",
          cleanupError
        );
      }
    }
  }
};

const suggestMembers =
  async (
    req,
    res
  ) => {
    try {
      const {
        title,
        description,
      } = req.body;

      if (!title) {
        return res
          .status(400)
          .json({
            message:
              "Task title is required",
          });
      }

      const candidates =
        await getCandidates();

      const ranked =
        candidates
          .map(
            (candidate) => {
              const result =
                scoreCandidate(
                  candidate,
                  {
                    title,
                    description,
                  }
                );

              return {
                ...candidate,
                assignment_score:
                  result.score,

                matched_skills:
                  result.matchedSkills,

                assignment_reason:
                  result.reason,
              };
            }
          )
          .sort(
            (a, b) =>
              b.assignment_score -
              a.assignment_score
          );

      return res
        .status(200)
        .json({
          suggestions:
            ranked,
        });
    } catch (error) {
      console.error(
        "SUGGEST MEMBERS ERROR:",
        error
      );

      return res
        .status(500)
        .json({
          message:
            "Unable to generate suggestions",
        });
    }
  };

module.exports = {
  fetchTeam,
  fetchResume,
  uploadResume,
  suggestMembers,
};