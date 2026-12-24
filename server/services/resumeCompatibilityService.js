const mongoose = require("mongoose");
const Resume = require("../models/resumeModel");

const syncPrimaryResume = async ({
  userId,
  originalFilename,
  storageKey = "",
  mimeType = "",
  fileSize = 0,
  extractionStatus = "completed",
  analysisStatus = "",
  extractedText = "",
  aiMetadata = {},
}) => {
  if (!mongoose.isValidObjectId(userId)) {
    return { synced: false, reason: "invalid_user_id" };
  }
  if (mongoose.connection.readyState !== 1) {
    return { synced: false, reason: "database_unavailable" };
  }

  try {
    const resume = await Resume.findOneAndUpdate(
      { userId, isPrimary: true },
      {
        $set: {
          userId,
          originalFilename,
          storageKey,
          mimeType,
          fileSize,
          uploadDate: new Date(),
          extractionStatus,
          analysisStatus,
          extractedText,
          aiMetadata,
          isPrimary: true,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    );
    return { synced: Boolean(resume), resume };
  } catch (error) {
    console.error("Resume compatibility record sync failed:", error.message);
    return { synced: false, reason: "sync_error", errorCode: error.code || "" };
  }
};

module.exports = { syncPrimaryResume };
