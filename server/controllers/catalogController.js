const mongoose = require("mongoose");
const Domain = require("../models/domainModel");
const SkillCatalog = require("../models/skillCatalogModel");
const UserSkill = require("../models/userSkillModel");
const SkillRequest = require("../models/skillRequestModel");
const {
  findExistingSkill,
  findDomains,
  validateAndProcessSkillRequest,
} = require("../services/skillWorkflowService");

const listDomains = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const query = search
      ? { status: "active", name: { $regex: search, $options: "i" } }
      : { status: "active" };
    const domains = await Domain.find(query).sort({ name: 1 }).limit(100);
    return res.status(200).json(domains);
  } catch (error) {
    console.error("List domains error:", error);
    return res.status(500).json({ message: "Failed to load domains" });
  }
};

const searchSkills = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const domainId = String(req.query.domainId || "").trim();
    const query = { status: "active" };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { aliases: { $regex: search, $options: "i" } },
        { normalizedName: { $regex: SkillCatalog.normalizeName(search), $options: "i" } },
      ];
    }
    if (domainId) {
      if (!mongoose.isValidObjectId(domainId)) {
        return res.status(400).json({ message: "Invalid domain ID" });
      }
      query.domains = domainId;
    }
    const skills = await SkillCatalog.find(query)
      .populate("domains", "name normalizedName")
      .sort({ name: 1 })
      .limit(100);
    return res.status(200).json(skills);
  } catch (error) {
    console.error("Search skills error:", error);
    return res.status(500).json({ message: "Failed to search skills" });
  }
};

const listMySkills = async (req, res) => {
  try {
    const skills = await UserSkill.find({ userId: req.user.id })
      .populate("skillId")
      .populate("selectedDomains", "name normalizedName")
      .sort({ createdAt: -1 });
    return res.status(200).json(skills);
  } catch (error) {
    console.error("List user skills error:", error);
    return res.status(500).json({ message: "Failed to load selected skills" });
  }
};

const selectSkill = async (req, res) => {
  try {
    const { skillId } = req.params;
    const {
      declaredProficiency = "beginner",
      declaredExperienceYears = 0,
      selectedDomains = [],
    } = req.body || {};

    if (!mongoose.isValidObjectId(skillId)) {
      return res.status(400).json({ message: "Invalid skill ID" });
    }
    if (!["beginner", "intermediate", "advanced", "expert"].includes(declaredProficiency)) {
      return res.status(400).json({ message: "Invalid declared proficiency" });
    }
    if (!Number.isFinite(Number(declaredExperienceYears)) ||
        Number(declaredExperienceYears) < 0 ||
        Number(declaredExperienceYears) > 100) {
      return res.status(400).json({ message: "Invalid declared experience" });
    }
    if (!Array.isArray(selectedDomains)) {
      return res.status(400).json({ message: "selectedDomains must be an array" });
    }
    if (!selectedDomains.length) {
      return res.status(400).json({
        message: "At least one valid domain is required",
      });
    }

    const skill = await SkillCatalog.findOne({ _id: skillId, status: "active" });
    if (!skill) return res.status(404).json({ message: "Active skill not found" });

    const domains = await findDomains(selectedDomains);
    if (!domains.length || domains.length !== selectedDomains.length) {
      return res.status(400).json({
        message: "At least one valid active domain is required",
      });
    }
    const selection = await UserSkill.create({
      userId: req.user.id,
      skillId: skill._id,
      declaredProficiency,
      declaredExperienceYears: Number(declaredExperienceYears),
      selectedDomains: domains.map((domain) => domain._id),
      verificationStatus: "self_declared",
      verifiedProficiency: "",
      evidence: {
        resumeSupported: false,
        assessmentVerified: false,
        projectVerified: false,
        performanceVerified: false,
        evidenceReferences: [],
      },
    });

    await selection.populate("skillId");
    return res.status(201).json(selection);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "This skill is already selected" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: "Skill selection is invalid" });
    }
    console.error("Select skill error:", error);
    return res.status(500).json({ message: "Failed to select skill" });
  }
};

const removeMySkill = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.selectionId)) {
      return res.status(400).json({ message: "Invalid skill selection ID" });
    }
    const removed = await UserSkill.findOneAndDelete({
      _id: req.params.selectionId,
      userId: req.user.id,
    });
    if (!removed) return res.status(404).json({ message: "Selected skill not found" });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Remove skill error:", error);
    return res.status(500).json({ message: "Failed to remove skill" });
  }
};

const submitSkillRequest = async (req, res) => {
  try {
    const {
      requestedSkillName,
      description = "",
      proposedDomains = [],
    } = req.body || {};

    if (typeof requestedSkillName !== "string" ||
        requestedSkillName.trim().length < 2 ||
        requestedSkillName.trim().length > 160) {
      return res.status(400).json({ message: "A valid skill name is required" });
    }
    if (!Array.isArray(proposedDomains) || !proposedDomains.length) {
      return res.status(400).json({ message: "At least one proposed domain is required" });
    }

    const domains = await findDomains(proposedDomains);
    if (!domains.length) {
      return res.status(400).json({ message: "At least one active domain is required" });
    }

    const existing = await findExistingSkill(requestedSkillName);
    if (existing) {
      const duplicateRequest = await SkillRequest.create({
        requestedBy: req.user.id,
        requestedSkillName: requestedSkillName.trim(),
        normalizedSkillName: SkillRequest.normalizeName(requestedSkillName),
        description: String(description).trim(),
        proposedDomains: domains.map((domain) => domain._id),
        status: "duplicate",
        validationSource: "system",
        aiValidation: {
          duplicateDetected: true,
          matchedSkillId: existing._id,
          isValid: true,
          confidenceScore: 100,
          suggestedCanonicalName: existing.name,
          validatedAt: new Date(),
          reasoning: "The normalized name or alias already exists in the active catalogue.",
        },
        approvedSkillId: existing._id,
      });
      return res.status(200).json({
        request: duplicateRequest,
        existingSkill: existing,
      });
    }

    let request;
    try {
      request = await SkillRequest.create({
        requestedBy: req.user.id,
        requestedSkillName: requestedSkillName.trim(),
        normalizedSkillName: SkillRequest.normalizeName(requestedSkillName),
        description: String(description).trim(),
        proposedDomains: domains.map((domain) => domain._id),
        status: "pending_ai_validation",
        validationSource: "system",
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ message: "A matching skill request already exists" });
      }
      throw error;
    }

    const result = await validateAndProcessSkillRequest(request);
    return res.status(201).json(result);
  } catch (error) {
    console.error("Submit skill request error:", error);
    return res.status(500).json({ message: "Failed to submit skill request" });
  }
};

const listMyRequests = async (req, res) => {
  try {
    const requests = await SkillRequest.find({ requestedBy: req.user.id })
      .populate("proposedDomains", "name")
      .populate("approvedSkillId", "name normalizedName")
      .sort({ createdAt: -1 })
      .limit(100);
    return res.status(200).json(requests);
  } catch (error) {
    console.error("List skill requests error:", error);
    return res.status(500).json({ message: "Failed to load skill requests" });
  }
};

const listPendingRequests = async (req, res) => {
  try {
    const requests = await SkillRequest.find({ status: "pending_admin_review" })
      .populate("requestedBy", "full_name memberId email")
      .populate("proposedDomains", "name")
      .sort({ createdAt: 1 })
      .limit(200);
    return res.status(200).json(requests);
  } catch (error) {
    console.error("List pending requests error:", error);
    return res.status(500).json({ message: "Failed to load pending requests" });
  }
};

const reviewSkillRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const { action, reviewComment = "" } = req.body || {};

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({ message: "Invalid skill request ID" });
    }
    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ message: "Review action must be approve or reject" });
    }

    const request = await SkillRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: "Skill request not found" });
    if (request.status !== "pending_admin_review") {
      return res.status(409).json({ message: "Skill request is not awaiting administrator review" });
    }
    if (request.requestedBy.toString() === req.user.id) {
      return res.status(403).json({ message: "Users cannot approve their own skill requests" });
    }

    request.reviewedBy = req.user.id;
    request.reviewedAt = new Date();
    request.reviewComment = String(reviewComment).trim();
    request.validationSource = "admin";

    if (action === "reject") {
      request.status = "rejected";
      await request.save();
      return res.status(200).json(request);
    }

    const existing = await findExistingSkill(request.requestedSkillName);
    if (existing) {
      request.status = "duplicate";
      request.approvedSkillId = existing._id;
      request.aiValidation.matchedSkillId = existing._id;
      request.aiValidation.duplicateDetected = true;
      await request.save();
      return res.status(200).json({ request, existingSkill: existing });
    }

    const domains = await findDomains(request.proposedDomains);
    if (!domains.length) {
      return res.status(400).json({ message: "The request has no active proposed domains" });
    }

    let skill;
    try {
      skill = await SkillCatalog.create({
        name: request.requestedSkillName,
        normalizedName: SkillCatalog.normalizeName(request.requestedSkillName),
        description: request.description,
        category: domains[0].name,
        domains: domains.map((domain) => domain._id),
        aliases: [],
        status: "active",
        approvalSource: "admin",
      });
      request.status = "approved";
    } catch (error) {
      if (error.code === 11000) {
        skill = await findExistingSkill(request.requestedSkillName);
        request.status = skill ? "duplicate" : "pending_admin_review";
        if (skill) request.approvedSkillId = skill._id;
      } else {
        throw error;
      }
    }

    await request.save();
    return res.status(200).json({ request, existingSkill: skill });
  } catch (error) {
    console.error("Review skill request error:", error);
    return res.status(500).json({ message: "Failed to review skill request" });
  }
};

module.exports = {
  listDomains,
  searchSkills,
  listMySkills,
  selectSkill,
  removeMySkill,
  submitSkillRequest,
  listMyRequests,
  listPendingRequests,
  reviewSkillRequest,
};
