const mongoose = require("mongoose");

const migrationCheckpointSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    phaseName: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },
    status: {
      type: String,
      enum: [
        "running",
        "completed",
        "failed",
        "rolled_back",
        "partially_completed",
        "requires_manual_review",
        "committed_checkpoint_failed",
      ],
      required: true,
      index: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports =
  mongoose.model("MigrationCheckpoint", migrationCheckpointSchema);
