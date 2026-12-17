const assert = require("node:assert/strict");
const Module = require("node:module");
const test = require("node:test");

test("reanalyzeResume calls AI, persists results, and surfaces failures", async () => {
  const userModelPath = require.resolve("../models/userModel");
  const controllerPath = require.resolve("../controllers/resumeController");
  const axios = require("axios");
  const originalPost = axios.post;
  const previousUserModel = require.cache[userModelPath];
  const previousController = require.cache[controllerPath];
  const mockUser = {
    resume_text: "Projects: Built a React application.",
    async save() {
      this.saved = true;
    },
  };
  const mockUserModel = { findById: async () => mockUser };
  const userModule = new Module(userModelPath, module);
  userModule.filename = userModelPath;
  userModule.loaded = true;
  userModule.exports = mockUserModel;
  require.cache[userModelPath] = userModule;
  delete require.cache[controllerPath];

  const controller = require(controllerPath);
  const createResponse = () => ({
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  const request = { user: { id: "507f1f77bcf86cd799439011" } };
  const analysis = {
    skills: ["React"],
    normalizedSkills: ["React"],
    skillCategories: { frontend: ["React"] },
    skillEvidence: [{ name: "React", mentions: 1 }],
    primaryDomain: "Frontend Development",
    secondaryDomain: null,
    domainScores: { "Frontend Development": 42 },
    confidenceScore: 60,
    projectAnalysis: { projectText: "Built a React application." },
    recommendations: { learning: [] },
    modelVersion: "test",
    experience_years: 0,
  };

  try {
    axios.post = async () => ({ data: analysis });
    const success = createResponse();
    await controller.reanalyzeResume(request, success);
    assert.equal(success.statusCode, 200);
    assert.equal(success.body.analysis.primaryDomain, "Frontend Development");
    assert.deepEqual(mockUser.skills, ["React"]);
    assert.equal(mockUser.resume_analysis_status, "completed");
    assert.equal(mockUser.saved, true);

    mockUser.resume_text = "";
    const missingText = createResponse();
    await controller.reanalyzeResume(request, missingText);
    assert.equal(missingText.statusCode, 409);
    assert.equal(missingText.body.code, "RESUME_TEXT_MISSING");

    mockUser.resume_text = "Projects: Built a React application.";
    axios.post = async () => {
      const error = new Error("Request failed");
      error.response = { data: { detail: "Invalid AI service credentials." } };
      throw error;
    };
    const failed = createResponse();
    await controller.reanalyzeResume(request, failed);
    assert.equal(failed.statusCode, 502);
    assert.match(failed.body.message, /Invalid AI service credentials/);
  } finally {
    axios.post = originalPost;
    delete require.cache[controllerPath];
    delete require.cache[userModelPath];
    if (previousController) require.cache[controllerPath] = previousController;
    if (previousUserModel) require.cache[userModelPath] = previousUserModel;
  }
});
