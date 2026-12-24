const mongoose = require("mongoose");

const normalizeName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const slugify = (value) =>
  normalizeName(value).replace(/\s+/g, "-");

const domainSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    normalizedName: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    slug: { type: String, required: true, trim: true, maxlength: 180 },
    icon: { type: String, default: "", trim: true, maxlength: 120 },
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
  },
  { timestamps: true }
);

domainSchema.index({ normalizedName: 1 }, { unique: true });
domainSchema.index({ slug: 1 }, { unique: true });
domainSchema.index({ name: "text", normalizedName: "text" });

domainSchema.pre("validate", function normalizeDomain() {
  this.normalizedName = normalizeName(this.name);
  if (!this.slug) this.slug = slugify(this.name);
});

domainSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

domainSchema.statics.normalizeName = normalizeName;

module.exports = mongoose.model("Domain", domainSchema);
