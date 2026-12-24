const axios = require("axios");
const Domain = require("../models/domainModel");
const SkillCatalog = require("../models/skillCatalogModel");
const SkillRequest = require("../models/skillRequestModel");

const normalizeName = SkillCatalog.normalizeName;

const isValidCanonicalSkillName = (value) =>
  typeof value === "string" &&
  value.trim().length >= 2 &&
  value.trim().length <= 160 &&
  normalizeName(value).length >= 2;

const getConfidenceThreshold = () => {
  const configured = Number(process.env.SKILL_AI_CONFIDENCE_THRESHOLD);
  if (Number.isFinite(configured) && configured >= 0 && configured <= 100) {
    return configured;
  }
  return 80;
};

const findExistingSkill = async (name) => {
  const normalized = normalizeName(name);
  if (!normalized) return null;

  return SkillCatalog.findOne({
    status: "active",
    $or: [
      { normalizedName: normalized },
      { aliases: normalized },
    ],
  });
};

const findDomains = async (domainIdsOrNames) => {
  const values = Array.isArray(domainIdsOrNames) ? domainIdsOrNames : [];
  const objectIds = values.filter((value) => {
    try {
      return /^[a-f\d]{24}$/i.test(String(value));
    } catch {
      return false;
    }
  });
  const names = values.filter((value) => !objectIds.includes(value));

  const domains = await Domain.find({
    status: "active",
    $or: [
      ...(objectIds.length ? [{ _id: { $in: objectIds } }] : []),
      ...(names.length
        ? [{ normalizedName: { $in: names.map((name) => Domain.normalizeName(name)) } }]
        : []),
    ],
  }).limit(20);

  return domains;
};

const requestAiValidation = async (request, proposedDomainNames) => {
  try {
    const response = await axios.post(
      `${process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"}/validate-skill`,
      {
        skill_name: request.requestedSkillName,
        description: request.description,
        proposed_domains: proposedDomainNames,
      },
      {
        timeout: 30000,
        headers: process.env.AI_SERVICE_API_KEY
          ? { "x-ai-service-key": process.env.AI_SERVICE_API_KEY }
          : {},
      }
    );

    const data = response.data || {};
    if (typeof data !== "object" || Array.isArray(data)) {
      return {
        isValid: null,
        confidenceScore: 0,
        suggestedCanonicalName: "",
        suggestedDomains: [],
        duplicateDetected: false,
        reasoning: "Malformed AI skill validation response.",
        validatedAt: new Date(),
        modelVersion: "",
        validationAvailable: false,
      };
    }
    if (
      data.isValid !== null &&
      data.isValid !== true &&
      data.isValid !== false &&
      data.isValid !== undefined
    ) {
      throw new Error("Malformed AI skill validity");
    }
    if (
      typeof data.confidenceScore !== "number" ||
      !Number.isFinite(data.confidenceScore) ||
      data.confidenceScore < 0 ||
      data.confidenceScore > 100
    ) {
      throw new Error("Malformed AI confidence score");
    }
    if (
      typeof data.suggestedCanonicalName !== "string" ||
      !Array.isArray(data.suggestedDomains) ||
      !data.suggestedDomains.every((domain) => typeof domain === "string") ||
      typeof data.duplicateDetected !== "boolean" ||
      typeof data.reasoning !== "string" ||
      data.reasoning.length > 3000 ||
      typeof data.modelVersion !== "string" ||
      data.modelVersion.length > 120 ||
      typeof data.validationAvailable !== "undefined" &&
      typeof data.validationAvailable !== "boolean"
    ) {
      throw new Error("Malformed AI skill suggestion fields");
    }

    const canonicalName = data.suggestedCanonicalName.trim();
    if (canonicalName && !isValidCanonicalSkillName(canonicalName)) {
      throw new Error("Malformed AI canonical skill name");
    }

    const normalizedSuggestedDomains = [
      ...new Set(
        data.suggestedDomains
          .map((domain) => String(domain).trim())
          .filter(Boolean)
          .map((domain) => Domain.normalizeName(domain))
      ),
    ];

    return {
      isValid:
        typeof data.isValid === "boolean" ? data.isValid : null,
      confidenceScore:
        typeof data.confidenceScore === "number"
          ? data.confidenceScore
          : 0,
      suggestedCanonicalName: canonicalName,
      suggestedDomains: normalizedSuggestedDomains,
      duplicateDetected: Boolean(data.duplicateDetected),
      reasoning: typeof data.reasoning === "string" ? data.reasoning : "",
      validatedAt: new Date(),
      modelVersion: typeof data.modelVersion === "string" ? data.modelVersion : "",
      validationAvailable: data.validationAvailable !== false,
    };
  } catch (error) {
    return {
      isValid: null,
      confidenceScore: 0,
      suggestedCanonicalName: "",
      suggestedDomains: [],
      duplicateDetected: false,
      reasoning: "AI validation service unavailable; administrator review is required.",
      validatedAt: new Date(),
      modelVersion: "",
      validationAvailable: false,
    };
  }
};

const validateAndProcessSkillRequest = async (request) => {
  const domainNames = await Promise.all(
    (request.proposedDomains || []).map(async (domainId) => {
      const domain = await Domain.findById(domainId).select("name");
      return domain?.name || "";
    })
  );

  const aiValidation = await requestAiValidation(request, domainNames.filter(Boolean));
  request.aiValidation = aiValidation;
  request.validationSource = aiValidation.validationAvailable ? "ai" : "system";
  delete aiValidation.validationAvailable;

  const localMatch = await findExistingSkill(request.requestedSkillName);
  if (localMatch) {
    request.status = "duplicate";
    request.approvedSkillId = localMatch._id;
    request.aiValidation.matchedSkillId = localMatch._id;
    request.aiValidation.duplicateDetected = true;
    await request.save();
    return { request, existingSkill: localMatch };
  }

  if (!aiValidation.validationAvailable && aiValidation.isValid === null) {
    request.status = "pending_admin_review";
    await request.save();
    return { request, existingSkill: null };
  }

  const score = aiValidation.confidenceScore || 0;
  const confidenceThreshold = getConfidenceThreshold();

  if (aiValidation.isValid === false && score >= confidenceThreshold) {
    request.status = "rejected";
    await request.save();
    return { request, existingSkill: null };
  }

  if (aiValidation.isValid === true && score >= confidenceThreshold) {
    const canonicalName =
      aiValidation.suggestedCanonicalName?.trim() ||
      request.requestedSkillName.trim();
    if (!isValidCanonicalSkillName(canonicalName)) {
      request.status = "pending_admin_review";
      request.aiValidation.reasoning =
        `${request.aiValidation.reasoning || ""} AI suggested an invalid canonical skill name.`.trim();
      await request.save();
      return { request, existingSkill: null };
    }

    if (aiValidation.suggestedDomains.length) {
      const validatedSuggestedDomains =
        await findDomains(aiValidation.suggestedDomains);
      if (
        validatedSuggestedDomains.length !==
        aiValidation.suggestedDomains.length
      ) {
        request.status = "pending_admin_review";
        request.aiValidation.reasoning =
          `${request.aiValidation.reasoning || ""} AI suggested one or more invalid catalogue domains.`.trim();
        await request.save();
        return { request, existingSkill: null };
      }
    }
    const canonicalMatch = await findExistingSkill(canonicalName);
    if (canonicalMatch) {
      request.status = "duplicate";
      request.approvedSkillId = canonicalMatch._id;
      request.aiValidation.matchedSkillId = canonicalMatch._id;
      request.aiValidation.duplicateDetected = true;
      await request.save();
      return { request, existingSkill: canonicalMatch };
    }

    const suggestedDomains = await findDomains([
      ...request.proposedDomains,
      ...aiValidation.suggestedDomains,
    ]);
    if (!suggestedDomains.length) {
      request.status = "pending_admin_review";
      await request.save();
      return { request, existingSkill: null };
    }

    let skill;
    let createdNew = true;
    try {
      skill = await SkillCatalog.create({
        name: canonicalName,
        normalizedName: normalizeName(canonicalName),
        description: request.description,
        category: suggestedDomains[0].name,
        domains: suggestedDomains.map((domain) => domain._id),
        aliases: [],
        status: "active",
        approvalSource: "ai",
      });
    } catch (error) {
      if (error.code === 11000) {
        createdNew = false;
        skill = await findExistingSkill(canonicalName);
        if (skill) {
          const missingDomainIds = suggestedDomains
            .map((domain) => domain._id)
            .filter((domainId) =>
              !skill.domains.some((existing) => existing.toString() === domainId.toString())
            );
          if (missingDomainIds.length) {
            skill.domains.push(...missingDomainIds);
            await skill.save();
          }
        }
      } else {
        throw error;
      }
    }

    if (skill) {
      request.status = createdNew ? "approved" : "duplicate";
      request.approvedSkillId = skill._id;
      request.aiValidation.matchedSkillId = skill._id;
      request.aiValidation.duplicateDetected = !createdNew;
      await request.save();
      return { request, existingSkill: skill };
    }
  }

  request.status = "pending_admin_review";
  await request.save();
  return { request, existingSkill: null };
};

module.exports = {
  normalizeName,
  isValidCanonicalSkillName,
  getConfidenceThreshold,
  findExistingSkill,
  findDomains,
  validateAndProcessSkillRequest,
};
