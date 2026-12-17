const mongoose = require("mongoose");

const evidenceSchema = new mongoose.Schema(
  {
    resumeSupported: { type: Boolean, default: false },
    assessmentVerified: { type: Boolean, default: false },
    projectVerified: { type: Boolean, default: false },
    performanceVerified: { type: Boolean, default: false },
    evidenceReferences: [{ type: mongoose.Schema.Types.Mixed, default: [] }],
  },
  { _id: false }
);

const userSkillSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "SkillCatalog", required: true, index: true },
    declaredProficiency: {
      type: String,
      enum: ["beginner", "intermediate", "advanced", "expert"],
      default: "beginner",
    },
    declaredExperienceYears: { type: Number, default: 0, min: 0, max: 100 },
    selectedDomains: [{ type: mongoose.Schema.Types.ObjectId, ref: "Domain" }],
    verificationStatus: {
      type: String,
      enum: [
        "self_declared",
        "resume_supported",
        "assessment_verified",
        "project_verified",
        "performance_verified",
        "needs_review",
      ],
      default: "self_declared",
    },
    verifiedProficiency: {
      type: String,
      enum: ["", "beginner", "intermediate", "advanced", "expert"],
      default: "",
    },
    evidence: { type: evidenceSchema, default: () => ({}) },
  },
  { timestamps: true }
);

userSkillSchema.index({ userId: 1, skillId: 1 }, { unique: true });

userSkillSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("UserSkill", userSkillSchema);
