 
const User = require("../models/userModel");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const path = require("path");
const axios = require("axios");
const mongoose = require("mongoose");
const { syncPrimaryResume } = require("../services/resumeCompatibilityService");

const getAiErrorMessage = (error) => {
  const serviceMessage =
    error.response?.data?.detail ||
    error.response?.data?.message;

  if (typeof serviceMessage === "string" && serviceMessage.trim()) {
    return serviceMessage.trim().slice(0, 240);
  }

  if (error.code) {
    return `AI service request failed (${error.code}).`;
  }

  return "AI service returned an invalid response.";
};

const clearResumeAnalysis = (user) => {
  user.skills = [];
  user.normalized_skills = [];
  user.skill_categories = {};
  user.skill_evidence = [];
  user.primary_domain = "";
  user.secondary_domain = "";
  user.specialization = "";
  user.professional_role = "";
  user.technology_ecosystem = "";
  user.technology_relationships = [];
  user.proposed_domains = [];
  user.domain_scores = {};
  user.confidence_score = 0;
  user.evidence = [];
  user.project_analysis = {};
  user.recommendations = {};
  user.model_version = "";
  user.classification_method = "";
  user.llm_usage = {};
  user.experience_years = 0;
  user.resume_analyzed_at = null;
};

const uploadResume = async (req, res) => {
  try {
    // Check whether a file was uploaded
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload a resume."
      });
    }

    let extractedText = "";

    const extension = path
      .extname(req.file.originalname)
      .toLowerCase();

    try {
      if (extension === ".pdf") {
        const pdfData = await pdfParse(req.file.buffer);
        extractedText = pdfData.text || "";
      } else if (extension === ".docx") {
        const result = await mammoth.extractRawText({
          buffer: req.file.buffer
        });

        extractedText = result.value || "";
      } else if (extension === ".txt") {
        extractedText = req.file.buffer.toString("utf8");
      } else {
        return res.status(400).json({
          message: "Only PDF, DOCX and TXT resumes are allowed."
        });
      }
    } catch (error) {
      console.error("Resume text extraction error:", error.message);

      return res.status(400).json({
        message: "Unable to read the uploaded resume."
      });
    }

    extractedText = extractedText.trim();

    // Check extracted text
    if (!extractedText) {
      return res.status(400).json({
        message: "No readable text found in the resume."
      });
    }

    // Limit extracted text
    if (extractedText.length > 50000) {
      return res.status(400).json({
        message: "Resume text is too large."
      });
    }

    // Find logged-in user
    if (!mongoose.isValidObjectId(req.user?.id)) {
      return res.status(401).json({
        message: "Invalid authentication",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    // Save resume information
    user.resume_file_name = path.basename(
      req.file.originalname
    );

    user.resume_text = extractedText;
    user.resume_analysis_status = "unavailable";
    clearResumeAnalysis(user);
    await user.save();
    const initialResumeSync = await syncPrimaryResume({
      userId: req.user.id,
      originalFilename: path.basename(req.file.originalname),
      storageKey: "",
      mimeType: req.file.mimetype || "",
      fileSize: req.file.size || 0,
      extractionStatus: "completed",
      analysisStatus: "unavailable",
      extractedText,
      aiMetadata: {},
    });

    // Send resume text to Python AI service
    let analysis = null;

    try {
      const aiResponse = await axios.post(
        `${process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"}/analyze-resume`,
        {
          resume_text: extractedText
        },
        {
          timeout: 90000,
          headers: process.env.AI_SERVICE_API_KEY
            ? { "x-ai-service-key": process.env.AI_SERVICE_API_KEY }
            : {}
        }
      );

      analysis = aiResponse.data;
      if (!analysis || !Array.isArray(analysis.skills)) {
        throw new Error("AI service response did not contain a skills list.");
      }

      // Save AI analysis in MongoDB
      user.skills = analysis.skills || [];
      user.specialization =
        analysis.specialization || "";

      user.experience_years =
        analysis.experience_years || 0;
      user.normalized_skills = analysis.normalizedSkills || analysis.normalized_skills || analysis.skills || [];
      user.skill_categories = analysis.skillCategories || analysis.skill_categories || {};
      user.skill_evidence = analysis.skillEvidence || analysis.skill_evidence || analysis.extractedSkills || [];
      user.primary_domain = analysis.primaryDomain || analysis.primary_domain || "";
      user.secondary_domain = analysis.secondaryDomain || analysis.secondary_domain || "";
      user.domain_scores = analysis.domainScores || analysis.domain_scores || {};
      user.confidence_score = analysis.confidenceScore || analysis.confidence_score || analysis.confidence || 0;
      user.evidence = analysis.evidence || [];
      user.project_analysis = analysis.projectAnalysis || analysis.project_analysis || {};
      user.recommendations = analysis.recommendations || {};
      user.model_version = analysis.modelVersion || analysis.model_version || "";
      user.professional_role = analysis.professionalRole || analysis.professional_role || "";
      user.technology_ecosystem = analysis.technologyEcosystem || analysis.technology_ecosystem || "";
      user.technology_relationships = analysis.technologyRelationships || analysis.technology_relationships || [];
      user.proposed_domains = analysis.proposedDomains || analysis.proposed_domains || [];
      user.classification_method = analysis.classificationMethod || analysis.classification_method || "";
      user.llm_usage = analysis.llmUsage || analysis.llm_usage || {};
      user.resume_analyzed_at = new Date();

      user.resume_analysis_status = "completed";

    } catch (aiError) {
      console.error(
        "Python AI service error:",
        aiError.code || aiError.message
      );
      return res.status(502).json({
        message: `Resume saved, but analysis failed: ${getAiErrorMessage(aiError)}`,
        code: "AI_ANALYSIS_FAILED",
        resume_saved: true,
        analysis_status: "unavailable",
      });
    }

    // Save resume and analysis
    await user.save();
    const resumeSync = await syncPrimaryResume({
      userId: req.user.id,
      originalFilename: path.basename(req.file.originalname),
      storageKey: "",
      mimeType: req.file.mimetype || "",
      fileSize: req.file.size || 0,
      extractionStatus: "completed",
      analysisStatus: "completed",
      extractedText,
      aiMetadata: analysis,
    });

    return res.status(200).json({
      message: "Resume uploaded successfully.",
      resume_file_name: user.resume_file_name,
      text_length: extractedText.length,
      analysis_status: "completed",
      resume_analysis_status: user.resume_analysis_status,
      analysis,
      resume_compatibility: resumeSync.synced
        ? "synchronized"
        : `synchronization_failed:${resumeSync.reason || "unknown"}`
    });

  } catch (error) {
    console.error(
      "Resume upload error:",
      error
    );

    return res.status(500).json({
      message: "Failed to process resume."
    });
  }
};

const reanalyzeResume = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.user?.id)) {
      return res.status(401).json({ message: "Invalid authentication" });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    if (!user.resume_text || !user.resume_text.trim()) {
      return res.status(409).json({
        message: "Stored resume text is unavailable. Re-upload your resume before analyzing it again.",
        code: "RESUME_TEXT_MISSING",
      });
    }

    const aiResponse = await axios.post(
      `${process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"}/analyze-resume`,
      { resume_text: user.resume_text },
      {
        timeout: 90000,
        headers: process.env.AI_SERVICE_API_KEY
          ? { "x-ai-service-key": process.env.AI_SERVICE_API_KEY }
          : {}
      }
    );
    const analysis = aiResponse.data;
    if (!analysis || !Array.isArray(analysis.skills)) {
      return res.status(502).json({
        message: "AI service response did not contain a skills list.",
        code: "INVALID_AI_RESPONSE",
      });
    }

    user.skills = analysis.skills || [];
    user.specialization = analysis.specialization || "";
    user.experience_years = analysis.experience_years || 0;
    user.normalized_skills = analysis.normalizedSkills || analysis.skills || [];
    user.skill_categories = analysis.skillCategories || {};
    user.skill_evidence = analysis.skillEvidence || [];
    user.primary_domain = analysis.primaryDomain || "";
    user.secondary_domain = analysis.secondaryDomain || "";
    user.domain_scores = analysis.domainScores || {};
    user.confidence_score = analysis.confidenceScore || 0;
    user.evidence = analysis.evidence || [];
    user.project_analysis = analysis.projectAnalysis || {};
    user.recommendations = analysis.recommendations || {};
    user.model_version = analysis.modelVersion || "";
    user.professional_role = analysis.professionalRole || "";
    user.technology_ecosystem = analysis.technologyEcosystem || "";
    user.technology_relationships = analysis.technologyRelationships || [];
    user.proposed_domains = analysis.proposedDomains || [];
    user.classification_method = analysis.classificationMethod || "";
    user.llm_usage = analysis.llmUsage || {};
    user.resume_analysis_status = "completed";
    user.resume_analyzed_at = new Date();
    await user.save();
    const resumeSync = await syncPrimaryResume({
      userId: req.user.id,
      originalFilename: user.resume_file_name || "resume",
      storageKey: "",
      mimeType: "",
      fileSize: 0,
      extractionStatus: "completed",
      analysisStatus: "completed",
      extractedText: user.resume_text,
      aiMetadata: analysis,
    });

    return res.status(200).json({
      message: "Resume reanalyzed successfully.",
      analysis,
      resume_compatibility: resumeSync.synced
        ? "synchronized"
        : `synchronization_failed:${resumeSync.reason || "unknown"}`,
    });
  } catch (error) {
    console.error("Resume reanalysis error:", error.code || error.message);
    return res.status(502).json({
      message: `Resume reanalysis failed: ${getAiErrorMessage(error)}`,
      code: "RESUME_REANALYSIS_FAILED",
    });
  }
};

module.exports = {
  uploadResume,
  reanalyzeResume,
};
