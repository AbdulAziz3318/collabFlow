const mongoose = require("mongoose");

const normalizeName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const aiValidationSchema = new mongoose.Schema(
  {
    isValid: { type: Boolean, default: null },
    confidenceScore: { type: Number, default: null, min: 0, max: 100 },
    suggestedCanonicalName: { type: String, default: "", trim: true, maxlength: 160 },
    suggestedDomains: [{ type: String, trim: true, maxlength: 160 }],
    matchedSkillId: { type: mongoose.Schema.Types.ObjectId, ref: "SkillCatalog", default: null },
    duplicateDetected: { type: Boolean, default: false },
    reasoning: { type: String, default: "", trim: true, maxlength: 3000 },
    validatedAt: { type: Date, default: null },
    modelVersion: { type: String, default: "", trim: true, maxlength: 120 },
  },
  { _id: false }
);

const skillRequestSchema = new mongoose.Schema(
  {
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    requestedSkillName: { type: String, required: true, trim: true, maxlength: 160 },
    normalizedSkillName: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    proposedDomains: [{ type: mongoose.Schema.Types.ObjectId, ref: "Domain", required: true }],
    status: {
      type: String,
      enum: ["pending_ai_validation", "approved", "pending_admin_review", "rejected", "duplicate"],
      default: "pending_ai_validation",
      index: true,
    },
    validationSource: { type: String, enum: ["ai", "admin", "system"], default: "system" },
    aiValidation: { type: aiValidationSchema, default: () => ({}) },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    reviewComment: { type: String, default: "", trim: true, maxlength: 3000 },
    approvedSkillId: { type: mongoose.Schema.Types.ObjectId, ref: "SkillCatalog", default: null },
  },
  { timestamps: true }
);

skillRequestSchema.index({ normalizedSkillName: 1, status: 1 });
skillRequestSchema.index({ requestedBy: 1, createdAt: -1 });

skillRequestSchema.pre("validate", function normalizeRequest() {
  this.normalizedSkillName = normalizeName(this.requestedSkillName);
});

skillRequestSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

skillRequestSchema.statics.normalizeName = normalizeName;

module.exports = mongoose.model("SkillRequest", skillRequestSchema);
