const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    originalFilename: { type: String, required: true, trim: true, maxlength: 255 },
    storageKey: { type: String, default: "", trim: true, maxlength: 1000 },
    mimeType: { type: String, default: "", trim: true, maxlength: 160 },
    fileSize: { type: Number, default: 0, min: 0 },
    uploadDate: { type: Date, default: Date.now },
    extractionStatus: {
      type: String,
      enum: ["pending", "completed", "failed", "not_available"],
      default: "pending",
    },
    analysisStatus: {
      type: String,
      enum: ["", "pending", "completed", "unavailable", "failed"],
      default: "",
    },
    extractedText: { type: String, default: "" },
    aiMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isPrimary: { type: Boolean, default: true },
  },
  { timestamps: true }
);

resumeSchema.index(
  { userId: 1, isPrimary: 1 },
  { unique: true, partialFilterExpression: { isPrimary: true } }
);

resumeSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.extractedText;
    return ret;
  },
});

module.exports = mongoose.model("Resume", resumeSchema);
