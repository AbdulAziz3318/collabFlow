const mongoose = require("mongoose");

const normalizeName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const skillCatalogSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    normalizedName: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    category: { type: String, default: "", trim: true, maxlength: 160 },
    domains: [{ type: mongoose.Schema.Types.ObjectId, ref: "Domain", required: true }],
    aliases: [{ type: String, trim: true, maxlength: 160 }],
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
    approvalSource: { type: String, enum: ["seed", "ai", "admin"], default: "seed" },
  },
  { timestamps: true }
);

skillCatalogSchema.index({ normalizedName: 1 }, { unique: true });
skillCatalogSchema.index({ aliases: 1 });
skillCatalogSchema.index({ domains: 1, status: 1 });
skillCatalogSchema.index({ name: "text", aliases: "text", normalizedName: "text" });

skillCatalogSchema.pre("validate", function normalizeSkill() {
  this.normalizedName = normalizeName(this.name);
  this.aliases = [...new Set((this.aliases || []).map(normalizeName).filter(Boolean))];
});

skillCatalogSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

skillCatalogSchema.statics.normalizeName = normalizeName;

module.exports = mongoose.model("SkillCatalog", skillCatalogSchema);
