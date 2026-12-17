const test = require("node:test");
const assert = require("node:assert/strict");

const Domain = require("../models/domainModel");
const SkillCatalog = require("../models/skillCatalogModel");
const UserSkill = require("../models/userSkillModel");
const SkillRequest = require("../models/skillRequestModel");
const Resume = require("../models/resumeModel");
const Project = require("../models/projectModel");
const User = require("../models/userModel");

test("domain and skill names normalize for duplicate detection", () => {
  assert.equal(Domain.normalizeName("  Frontend   Development "), "frontend development");
  assert.equal(SkillCatalog.normalizeName("React.js"), "react.js");
  assert.equal(SkillCatalog.normalizeName("  Machine   Learning "), "machine learning");
  assert.equal(SkillRequest.normalizeName("C++"), "c++");
});

test("user profile and platform role fields preserve compatibility defaults", () => {
  const user = new User({
    full_name: "Test User",
    email: "test@example.com",
    password: "hashed",
    memberId: "CF-001",
  });

  assert.equal(user.platformRole, "user");
  assert.equal(user.profileCompleted, false);
  assert.equal(user.availability, "");
  assert.equal(user.graduationYear, null);
});

test("user skill verification is separate from declared proficiency", () => {
  const selection = new UserSkill({
    userId: "507f1f77bcf86cd799439011",
    skillId: "507f1f77bcf86cd799439012",
    declaredProficiency: "advanced",
    verifiedProficiency: "",
    verificationStatus: "self_declared",
  });

  const error = selection.validateSync();
  assert.equal(error, undefined);
  assert.equal(selection.declaredProficiency, "advanced");
  assert.equal(selection.verifiedProficiency, "");
  assert.equal(selection.verificationStatus, "self_declared");
});

test("catalogue, user selection, request and resume indexes enforce uniqueness", () => {
  assert.equal(
    SkillCatalog.schema.indexes().some(([keys]) => keys.normalizedName === 1),
    true
  );
  assert.equal(
    UserSkill.schema.indexes().some(([keys]) =>
      keys.userId === 1 && keys.skillId === 1
    ),
    true
  );
  assert.equal(
    Resume.schema.indexes().some(([keys]) =>
      keys.userId === 1 && keys.isPrimary === 1
    ),
    true
  );
});

test("custom skill requests and resume statuses use allowed values", () => {
  const request = new SkillRequest({
    requestedBy: "507f1f77bcf86cd799439011",
    requestedSkillName: "Rust",
    proposedDomains: ["507f1f77bcf86cd799439012"],
  });
  assert.equal(request.status, "pending_ai_validation");
  assert.equal(SkillRequest.normalizeName(request.requestedSkillName), "rust");

  const resume = new Resume({
    userId: "507f1f77bcf86cd799439011",
    originalFilename: "resume.pdf",
  });
  assert.equal(resume.extractionStatus, "pending");
  assert.equal(resume.isPrimary, true);
});

test("project retains a primary leader and separate team role metadata", () => {
  const project = new Project({
    title: "Role Test",
    created_by: "507f1f77bcf86cd799439011",
    primaryLeader: "507f1f77bcf86cd799439011",
    members: [
      "507f1f77bcf86cd799439011",
      "507f1f77bcf86cd799439012",
    ],
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
      { userId: "507f1f77bcf86cd799439012", role: "member" },
    ],
  });

  const error = project.validateSync();
  assert.equal(error, undefined);
  assert.equal(project.teamRoles[0].role, "primary_leader");
});
